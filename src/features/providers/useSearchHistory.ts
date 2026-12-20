import { useCallback, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { recordDiscoveryAction } from '../../services/databaseService';
import { searchableHistory } from './discovery';
import { logger } from '../../utils/logger';

type History = { terms: string[]; viewed: string[] };
const empty: History = { terms: [], viewed: [] };
const prepend = (item: string, items: string[]) => [item, ...items.filter((x) => x !== item)].slice(0, 6);
const warn = (e: unknown) => logger.warn('[Search] could not save history', e);

export function useSearchHistory(userId: string | undefined) {
  const key = 'discovery.v1.' + (userId ?? 'guest');
  const [state, setState] = useState({ key, history: empty });
  const previous = useRef({ term: '', at: 0 });
  useEffect(() => {
    let active = true;
    previous.current = { term: '', at: 0 };
    if (userId)
      AsyncStorage.getItem(key)
        .then((raw) => {
          if (!active || !raw) return;
          const history = JSON.parse(raw) as History;
          if (Array.isArray(history.terms) && Array.isArray(history.viewed)) setState({ key, history });
        })
        .catch(warn);
    return () => {
      active = false;
    };
  }, [key, userId]);
  useEffect(() => {
    if (userId && state.key === key && (state.history.terms.length || state.history.viewed.length))
      AsyncStorage.setItem(key, JSON.stringify(state.history)).catch(warn);
  }, [state, key, userId]);
  const remember = useCallback(
    (query: string, provider?: { name: string; providerId: string }) => {
      const term = searchableHistory(query);
      if (!term && !provider) return;
      setState((old) => {
        const h = old.key === key ? old.history : empty;
        return {
          key,
          history: {
            terms: term ? prepend(term, h.terms) : h.terms,
            viewed: provider ? prepend(provider.name, h.viewed) : h.viewed,
          },
        };
      });
      if (!term || !userId) return;
      const last = previous.current;
      if (provider) void recordDiscoveryAction(term, { provider_id: provider.providerId }).catch(warn);
      else if (
        last.term &&
        Date.now() - last.at < 90000 &&
        !term.startsWith(last.term) &&
        !last.term.startsWith(term)
      )
        void recordDiscoveryAction(last.term, { revised_to: term }).catch(warn);
      previous.current = { term: provider ? '' : term, at: Date.now() };
    },
    [userId, key],
  );
  const clear = () => {
    setState({ key, history: empty });
    previous.current = { term: '', at: 0 };
    if (userId) AsyncStorage.removeItem(key).catch(warn);
  };
  return { history: state.key === key ? state.history : empty, remember, clear };
}
