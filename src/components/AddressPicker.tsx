import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import * as Haptics from 'expo-haptics';
import { useTranslation } from '../i18n';
import { asUkQuery, geocodeUkPlace, isInUk } from '../services/ukGeocode';
import { findUkAddressSuggestions, resolveUkAddress, type UkAddressSuggestion } from '../services/databaseService';
import { logger } from '../utils/logger';

export type AddressSelection = {
  address: string;
  coordinates: { latitude: number; longitude: number };
};

type AddressPickerProps = {
  value: string;
  onChange: (selection: AddressSelection) => void;
  accentColor?: string;
  disabled?: boolean;
};

type AddressResult = AddressSelection & { key: string; typed?: boolean };

function formatAddress(result: Location.LocationGeocodedAddress): string {
  // iOS routinely returns the SAME street line twice: once whole in `name`
  // ("207A Saint John's Road", sometimes "Wellspring House, 11 Seagull Lane")
  // and again split across `streetNumber` + `street`. The old dedupe compared
  // the three parts for exact equality, which never matches a whole line
  // against its own halves — so addresses were stored doubled
  // ("207A Saint John's Road 207A Saint John's Road") and shown that way to
  // whoever the release policy eventually hands them to.
  const name = (result.name ?? '').trim();
  const numbered = [result.streetNumber, result.street]
    .filter((part, index, parts) => Boolean(part) && parts.indexOf(part) === index)
    .join(' ')
    .trim();
  const street = !numbered
    ? name
    : !name
      ? numbered
      // A `name` that already contains the split form is the whole line; a
      // name that doesn't is a genuine building name and still leads it.
      : name.toLowerCase().includes(numbered.toLowerCase())
        ? name
        : `${name} ${numbered}`;
  return [street, result.district, result.city, result.region, result.postalCode, result.country]
    .filter(Boolean)
    .join(', ');
}

export const __formatAddressForTest = formatAddress;

const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// "Bramble Walk" and "Bramble's Walk" are the same street: every letter may be
// followed by an apostrophe, and any run of spaces matches any other.
function streetPattern(street: string): string {
  return street.replace(/['’‘`]/g, '').trim().split(/\s+/)
    .map(word => [...word].map(ch => escapeRegExp(ch) + (/[a-z]/i.test(ch) ? "['’‘`]?" : '')).join(''))
    .join('\\s+');
}

const UK_POSTCODE = /\b([A-Z]{1,2}\d[A-Z\d]?)\s*(\d[A-Z]{2})\b/i;

const loose = (text: string): string =>
  text.toLowerCase().replace(/['’‘`]/g, '').replace(/\s+/g, ' ').trim();

/**
 * Search geocodes the typed address to coordinates, then reverse-geocodes
 * those to show a full address. The reverse lookup answers with the nearest
 * door the map knows, so "30 Bramble Walk" came back (and was saved) as "26
 * Bramble Walk", a typed flat number vanished, and the postcode became the
 * neighbour's or just "AB1". The coordinates are right; the words are the
 * map's guess. So when the result is on the street the provider typed, their
 * house number and anything they wrote before it (a flat, a building) win,
 * and a full postcode they typed beats a partial or different one. A result
 * on another street is left as the map gave it.
 */
export function keepWhatWasTyped(
  result: Location.LocationGeocodedAddress,
  query: string,
): Location.LocationGeocodedAddress {
  let next = result;
  const street = (result.street ?? '').trim();
  const onStreet = street
    ? query.match(new RegExp(`(^|[\\s,])(\\d+[a-z]?)\\s+${streetPattern(street)}(?=$|[\\s,])`, 'i'))
    : null;

  const [, lead = '', number] = onStreet ?? [];
  if (onStreet && onStreet.index !== undefined && number) {
    const typed = number.toUpperCase();
    const line = `${typed} ${street}`;
    const name = (result.name ?? '').trim();
    const oldLine = result.streetNumber ? `${result.streetNumber} ${street}` : '';
    let nextName: string | null = oldLine && name.toLowerCase().includes(oldLine.toLowerCase())
      ? name.replace(new RegExp(escapeRegExp(oldLine), 'i'), line)
      // A name that is only the street (or the old number) would otherwise
      // lead the new line as if it were a building: "Bramble Walk 30 Bramble Walk".
      : !name || loose(name) === loose(street) || name === result.streetNumber
        ? null
        : name;
    const before = query.slice(0, onStreet.index + lead.length).replace(/[\s,]+$/, '').trim();
    if (before && !loose(nextName ?? '').includes(loose(before))) {
      nextName = `${before}, ${nextName ?? line}`;
    }
    next = { ...next, streetNumber: typed, name: nextName };
  }

  const typedPostcode = query.match(UK_POSTCODE);
  if (typedPostcode) {
    const full = `${typedPostcode[1] ?? ''} ${typedPostcode[2] ?? ''}`.toUpperCase();
    const mapped = (result.postalCode ?? '').toUpperCase().replace(/\s+/g, ' ').trim();
    const partial = !mapped || (!UK_POSTCODE.test(mapped) && full.startsWith(`${mapped} `));
    if (mapped !== full && (onStreet || partial)) next = { ...next, postalCode: full };
  }
  return next;
}

/**
 * What the person typed, tidied to save as it stands: spaces evened out and
 * the postcode in capitals with its space. Null without a full UK postcode,
 * which Publish requires anyway.
 */
export function typedAddressLine(query: string): string | null {
  const line = query.replace(/\s+/g, ' ').replace(/\s*,\s*/g, ', ').replace(/^[\s,]+|[\s,]+$/g, '');
  const postcode = line.match(UK_POSTCODE);
  if (!postcode || postcode.index === undefined) return null;
  const tidy = `${postcode[1] ?? ''} ${postcode[2] ?? ''}`.toUpperCase();
  return line.slice(0, postcode.index) + tidy + line.slice(postcode.index + postcode[0].length);
}

/**
 * Address search. As the person types, Royal Mail addresses (flats included)
 * come up from find-address-by-postcode; "Search address" adds the phone
 * map's matches and, first, exactly what they typed, placed by the map. When
 * the Royal Mail lookup is unavailable (no key, no credit, offline) the
 * on-device search still works on its own. It saves a full street address,
 * never the provider's public area.
 */
export default function AddressPicker({ value, onChange, accentColor = '#C2185B', disabled }: AddressPickerProps) {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  const [query, setQuery] = useState(value);
  const [results, setResults] = useState<AddressResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [suggestions, setSuggestions] = useState<UkAddressSuggestion[]>([]);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  // One failed lookup (no key yet, out of credit) stops asking again until
  // the picker is next opened, instead of failing on every letter.
  const lookupDown = useRef(false);
  const latestAsk = useRef(0);

  useEffect(() => {
    if (visible) {
      setQuery(value);
      lookupDown.current = false;
    }
  }, [value, visible]);

  useEffect(() => {
    const trimmed = query.trim();
    const ask = ++latestAsk.current;
    if (!visible || lookupDown.current || trimmed.length < 3) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(() => {
      findUkAddressSuggestions(trimmed)
        .then(found => { if (ask === latestAsk.current) setSuggestions(found); })
        .catch(error => {
          lookupDown.current = true;
          logger.warn('[AddressPicker] Royal Mail suggestions unavailable, using the phone search', error);
          if (ask === latestAsk.current) setSuggestions([]);
        });
    }, 300);
    return () => clearTimeout(timer);
  }, [query, visible]);

  const search = useCallback(async (address = query) => {
    const trimmed = address.trim();
    if (trimmed.length < 4) {
      setResults([]);
      return;
    }
    setSearching(true);
    try {
      // Asked as a UK address, and anything the geocoder still places abroad
      // dropped: Publish would only refuse it later.
      const matches = (await Location.geocodeAsync(asUkQuery(trimmed))).filter(isInUk);
      // geocodeAsync gives coordinates only. Reverse-geocode each match so the
      // provider selects a complete formatted address, not their search text.
      const reverseMatches = await Promise.all(
        matches.slice(0, 5).map(match => Location.reverseGeocodeAsync({
          latitude: match.latitude,
          longitude: match.longitude,
        }))
      );
      const mapped = reverseMatches
        .map(([address], index) => {
          const label = address ? formatAddress(keepWhatWasTyped(address, trimmed)) : '';
          const match = matches[index];
          return label && match
            ? { address: label, coordinates: { latitude: match.latitude, longitude: match.longitude }, key: label }
            : null;
        })
        .filter((result): result is AddressResult => result !== null)
        .filter((result, index, all) => all.findIndex(item => item.key === result.key) === index);
      // Exactly what they typed comes first, placed by the map's first match
      // or, failing that, by its postcode.
      const typedLine = typedAddressLine(trimmed);
      const first = matches[0];
      const typedPoint = typedLine
        ? first
          ? { latitude: first.latitude, longitude: first.longitude }
          : await geocodeUkPlace(typedLine.match(UK_POSTCODE)?.[0] ?? '')
        : null;
      const typed: AddressResult[] = typedLine && typedPoint
        ? [{ address: typedLine, coordinates: typedPoint, key: `typed:${typedLine}`, typed: true }]
        : [];
      setResults([...typed, ...mapped.filter(result => result.address.toLowerCase() !== typedLine?.toLowerCase())]);
    } catch {
      setResults([]);
      Alert.alert(t('discover.address.searchUnavailableTitle'), t('discover.address.searchUnavailable'));
    } finally {
      setSearching(false);
    }
  }, [query, t]);

  const handleUseCurrentLocation = useCallback(async () => {
    setSearching(true);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') {
        Alert.alert(t('discover.address.permissionTitle'), t('discover.address.permission'));
        return;
      }
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const [address] = await Location.reverseGeocodeAsync(position.coords);
      const formatted = address ? formatAddress(address) : '';
      if (!formatted) {
        Alert.alert(t('discover.address.notFoundTitle'), t('discover.address.notFound'));
        return;
      }
      setQuery(formatted);
      setResults([{
        address: formatted,
        coordinates: { latitude: position.coords.latitude, longitude: position.coords.longitude },
        key: formatted,
      }]);
    } catch {
      Alert.alert(t('discover.address.unavailableTitle'), t('discover.address.unavailable'));
    } finally {
      setSearching(false);
    }
  }, [t]);

  const selectAddress = (selection: AddressSelection) => {
    onChange(selection);
    setVisible(false);
    setResults([]);
    setSuggestions([]);
  };

  const pickSuggestion = async (suggestion: UkAddressSuggestion) => {
    setResolvingId(suggestion.id);
    try {
      const resolved = await resolveUkAddress(suggestion.id);
      const point = resolved.latitude !== null && resolved.longitude !== null
        ? { latitude: resolved.latitude, longitude: resolved.longitude }
        : await geocodeUkPlace(resolved.address.match(UK_POSTCODE)?.[0] ?? '');
      if (!point) {
        Alert.alert(t('discover.address.searchUnavailableTitle'), t('discover.address.searchUnavailable'));
        return;
      }
      selectAddress({ address: resolved.address, coordinates: point });
    } catch (error) {
      logger.warn('[AddressPicker] could not open a Royal Mail address', error);
      Alert.alert(t('discover.address.searchUnavailableTitle'), t('discover.address.searchUnavailable'));
    } finally {
      setResolvingId(null);
    }
  };

  return (
    <>
      <TouchableOpacity
        style={[styles.field, disabled && styles.disabled]}
        onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); setVisible(true); }}
        disabled={disabled}
        activeOpacity={0.75}
        accessibilityRole="button"
        accessibilityLabel={t('discover.address.chooseBusinessA11y')}
      >
        <Ionicons name="location-outline" size={20} color={accentColor} />
        <Text style={[styles.fieldText, !value && styles.placeholder]} numberOfLines={2}>
          {value || t('discover.address.fieldPlaceholder')}
        </Text>
        <Ionicons name="chevron-forward" size={18} color="#8B8B95" />
      </TouchableOpacity>

      <Modal visible={visible} animationType="slide" transparent statusBarTranslucent navigationBarTranslucent onRequestClose={() => setVisible(false)}>
        <View style={styles.modalRoot}>
          <Pressable style={styles.backdrop} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); setVisible(false); }} />
          <KeyboardAvoidingView
            style={styles.keyboardAvoiding}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          >
          <View style={styles.sheet}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>{t('discover.address.title')}</Text>
              <Text style={styles.subtitle}>{t('discover.address.subtitle')}</Text>
            </View>
            <TouchableOpacity onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); setVisible(false); }} hitSlop={12} accessibilityLabel={t('discover.address.closeA11y')}>
              <Ionicons name="close" size={24} color="#1C1C1E" />
            </TouchableOpacity>
          </View>

          <View style={styles.searchRow}>
            <Ionicons name="search" size={20} color="#6B6B73" />
            <TextInput
              value={query}
              onChangeText={text => { setQuery(text); setResults([]); }}
              placeholder={t('discover.address.example')}
              placeholderTextColor="#8B8B95"
              style={styles.input}
              autoCapitalize="words"
              autoCorrect={false}
              returnKeyType="search"
              onSubmitEditing={() => search()}
            />
            {searching ? <ActivityIndicator size="small" color={accentColor} /> : null}
          </View>

          <View style={styles.actions}>
            <TouchableOpacity style={[styles.actionButton, { borderColor: accentColor }]} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}); search(); }} disabled={searching}>
              <Text style={[styles.actionText, { color: accentColor }]}>{t('discover.address.search')}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.currentButton} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}); handleUseCurrentLocation(); }} disabled={searching}>
              <Ionicons name="navigate-outline" size={17} color="#1C1C1E" />
              <Text style={styles.currentText}>{t('discover.address.useCurrent')}</Text>
            </TouchableOpacity>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.results}>
            {suggestions.map(suggestion => (
              <TouchableOpacity key={suggestion.id} style={styles.result} disabled={resolvingId !== null} onPress={() => { Haptics.selectionAsync().catch(() => {}); pickSuggestion(suggestion); }}>
                <Ionicons name="location" size={20} color={accentColor} />
                <Text style={styles.resultText}>{suggestion.label}</Text>
                {resolvingId === suggestion.id ? <ActivityIndicator size="small" color={accentColor} /> : null}
              </TouchableOpacity>
            ))}
            {results.map(result => (
              <TouchableOpacity key={result.key} style={styles.result} onPress={() => { Haptics.selectionAsync().catch(() => {}); selectAddress(result); }}>
                <Ionicons name={result.typed ? 'create-outline' : 'location'} size={20} color={accentColor} />
                <View style={styles.resultBody}>
                  {result.typed ? <Text style={[styles.typedLabel, { color: accentColor }]}>{t('discover.address.useTyped')}</Text> : null}
                  <Text style={styles.resultText}>{result.address}</Text>
                </View>
              </TouchableOpacity>
            ))}
            {results.length === 0 && suggestions.length === 0 && !searching && (
              <Text style={styles.empty}>{t('discover.address.empty', { action: t('discover.address.search') })}</Text>
            )}
          </ScrollView>
          {Platform.OS === 'ios' ? <View style={styles.safeBottom} /> : null}
        </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  field: { minHeight: 54, borderWidth: 1, borderColor: 'rgba(60,60,67,0.18)', borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.62)', paddingHorizontal: 14, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 10 },
  disabled: { opacity: 0.5 }, fieldText: { flex: 1, color: '#1C1C1E', fontSize: 15, lineHeight: 20 }, placeholder: { color: '#8B8B95' },
  modalRoot: { flex: 1 }, backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.38)' }, keyboardAvoiding: { flex: 1, justifyContent: 'flex-end' }, sheet: { maxHeight: '82%', minHeight: 430, backgroundColor: '#FFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20 }, handle: { alignSelf: 'center', width: 38, height: 5, borderRadius: 3, backgroundColor: '#D1D1D6', marginTop: 10, marginBottom: 16 },
  header: { flexDirection: 'row', justifyContent: 'space-between', gap: 16 }, title: { color: '#1C1C1E', fontSize: 20, fontWeight: '700' }, subtitle: { marginTop: 4, maxWidth: 300, color: '#6B6B73', fontSize: 13, lineHeight: 18 },
  searchRow: { marginTop: 20, minHeight: 52, borderRadius: 12, paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center', gap: 9, backgroundColor: '#F2F2F7' }, input: { flex: 1, color: '#1C1C1E', fontSize: 15, paddingVertical: 12 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 12 }, actionButton: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 42, borderRadius: 10, borderWidth: 1 }, actionText: { fontWeight: '700', fontSize: 14 }, currentButton: { flex: 1.35, minHeight: 42, borderRadius: 10, backgroundColor: '#F2F2F7', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 }, currentText: { color: '#1C1C1E', fontWeight: '600', fontSize: 13 },
  results: { paddingTop: 14, paddingBottom: 16 }, result: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', paddingVertical: 15, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#D1D1D6' }, resultText: { flex: 1, color: '#1C1C1E', fontSize: 15, lineHeight: 21 }, resultBody: { flex: 1 }, typedLabel: { fontSize: 12, fontWeight: '700', marginBottom: 2 }, empty: { color: '#6B6B73', textAlign: 'center', marginTop: 30, fontSize: 14, lineHeight: 20 }, safeBottom: { height: 12 },
});
