// src/contexts/CartContext.tsx - COMPLETE UPDATED VERSION
import React, { createContext, useContext, useReducer, useCallback, useEffect, useMemo, useRef, ReactNode } from 'react';
import { Alert } from 'react-native';
import { logger } from '../utils/logger';
import { storage } from '../utils/storage';
import { STORAGE_KEYS } from '../utils/storageKeys';
import { getLiveProviderIds, getProviderBySlug, getProviderIdByDisplayName } from '../services/databaseService';
import { tr } from '../i18n';
import type { AddToCartParams, BookingSummary, CartItem, CartItemUpdates } from '../types/cart';

/**
 * Resolve a cart item to a real provider UUID: carried providerId → slug lookup
 * → display-name lookup. Returns null only when the provider genuinely can't be
 * found (deleted / renamed / offline). Used to guarantee every cart item is
 * linked to a bookable provider, so checkout never hits "couldn't link provider".
 */
async function resolveCartItemProviderId(p: {
  providerId?: string | undefined;
  providerSlug?: string | undefined;
  providerName: string;
}): Promise<string | null> {
  if (p.providerId) return p.providerId;
  if (p.providerSlug) {
    const bySlug = await getProviderBySlug(p.providerSlug).catch(() => null);
    if (bySlug?.id) return bySlug.id;
  }
  return getProviderIdByDisplayName(p.providerName).catch(() => null);
}
/**
 * The stored items whose provider is linked but no longer live. Items with no
 * resolved provider are left to the caller — they're removed for a different
 * reason (no link at all), not for being offline.
 */
export function offlineProviderItems(
  items: CartItem[],
  providerIdByItem: ReadonlyMap<string, string>,
  liveIds: ReadonlySet<string>,
): CartItem[] {
  return items.filter(it => {
    const providerId = providerIdByItem.get(it.id);
    return providerId !== undefined && !liveIds.has(providerId);
  });
}
export interface CartState {
  items: CartItem[];
  totalItems: number;
  totalPrice: number;
  /** Set when the reducer itself fails to apply an update (see cartReducer's
   *  own catch). The reducer is a plain function with no access to the
   *  screen's dialog system, so it can't show anything itself — it surfaces
   *  the failure through state instead, and the screen watching `cartError`
   *  is responsible for displaying and clearing it. */
  lastError: string | null;
}

export interface CartContextType {
  items: CartItem[];
  totalItems: number;
  totalPrice: number;
  /** Set when the cart reducer fails to apply an update. Show it via the
   *  screen's own dialog system, then call clearCartError(). */
  cartError: string | null;
  clearCartError: () => void;
  addToCart: (item: AddToCartParams) => void;
  addServiceInstance: (baseItem: CartItem) => void;
  removeFromCart: (itemId: string) => void;
  updateQuantity: (itemId: string, quantity: number) => void;
  updateCartItem: (itemId: string, updates: CartItemUpdates) => void;
  clearCart: () => void;
  clearProviderItems: (providerName: string) => void;
  getItemsByProvider: () => Record<string, CartItem[]>;
  getServiceInstances: (providerName: string, serviceId: string) => CartItem[];
  getServiceInstanceCount: (providerName: string, serviceId: string) => number;
  getProviderTotal: (providerName: string) => number;
  isItemInCart: (providerName: string, serviceId: string, selectedOptions?: Record<string, any>) => boolean;
  getItemQuantity: (providerName: string, serviceId: string, selectedOptions?: Record<string, any>) => number;
  getTotalServiceInstances: () => number;
  getBookingSummary: () => BookingSummary;
}

enum CartActionType {
  ADD_ITEM = 'ADD_ITEM',
  REMOVE_ITEM = 'REMOVE_ITEM',
  UPDATE_QUANTITY = 'UPDATE_QUANTITY',
  UPDATE_ITEM = 'UPDATE_ITEM',
  CLEAR_CART = 'CLEAR_CART',
  CLEAR_PROVIDER_ITEMS = 'CLEAR_PROVIDER_ITEMS',
  ADD_SERVICE_INSTANCE = 'ADD_SERVICE_INSTANCE',
  HYDRATE = 'HYDRATE',
  CLEAR_ERROR = 'CLEAR_ERROR'
}

type CartAction =
  | { type: CartActionType.ADD_ITEM; payload: AddToCartParams }
  | { type: CartActionType.REMOVE_ITEM; payload: { itemId: string } }
  | { type: CartActionType.UPDATE_QUANTITY; payload: { itemId: string; quantity: number } }
  | { type: CartActionType.UPDATE_ITEM; payload: { itemId: string; updates: CartItemUpdates } }
  | { type: CartActionType.CLEAR_CART }
  | { type: CartActionType.CLEAR_PROVIDER_ITEMS; payload: { providerName: string } }
  | { type: CartActionType.ADD_SERVICE_INSTANCE; payload: { baseItem: CartItem } }
  | { type: CartActionType.HYDRATE; payload: { items: CartItem[] } }
  | { type: CartActionType.CLEAR_ERROR };

const initialState: CartState = {
  items: [],
  totalItems: 0,
  totalPrice: 0,
  lastError: null
};

const safeGet = (obj: any, path: string, defaultValue: any = null): any => {
  try {
    const keys = path.split('.');
    let current = obj;
    for (const key of keys) {
      if (current?.[key] === undefined || current?.[key] === null) {
        return defaultValue;
      }
      current = current[key];
    }
    return current;
  } catch {
    return defaultValue;
  }
};

const generateItemId = (providerName: string, serviceId: string | number, instanceId?: string | number, selectedOptions: Record<string, any> = {}): string => {
  try {
    const optionsStr = Object.entries(selectedOptions)
      .sort()
      .map(([key, value]) => `${key}:${value}`)
      .join('|');
    const instanceStr = instanceId ? `_inst_${instanceId}` : '';
    return `${providerName}_${serviceId}${instanceStr}_${optionsStr}`;
  } catch {
    return `${providerName}_${serviceId}_${Date.now()}`;
  }
};

const calculateTotals = (items: CartItem[]) => {
  let totalItems = 0;
  let totalPrice = 0;
  
  for (const item of items) {
    const safeQuantity = Number(safeGet(item, 'quantity', 0));
    const basePrice = Number(safeGet(item, 'price', 0));
    const addOnsTotal = (item.addOns || []).reduce((sum, addOn) => {
      return sum + Number(addOn.price || 0);
    }, 0);
    const itemTotalPrice = (basePrice + addOnsTotal) * safeQuantity;
    totalItems += safeQuantity;
    totalPrice += itemTotalPrice;
  }
  
  return { totalItems, totalPrice };
};

const cartReducer = (state: CartState, action: CartAction): CartState => {
  try {
    switch (action.type) {
      case CartActionType.ADD_ITEM: {
        const {
          providerName,
          providerDisplayName,
          providerSlug,
          providerId,
          initialPromoCode,
          providerImage,
          providerService,
          service,
          quantity = 1,
          selectedOptions = {},
          forceNewInstance = false,
          selectedDate,
          selectedTime,
          notes,
          isDepositOnly,
          bookingBatchId,
          policySnapshot,
          emergencyRequest,
          waitlistHold,
          beforeBooking
        } = action.payload;

        const instanceId = forceNewInstance || safeGet(service, 'instanceId') ? 
          (safeGet(service, 'instanceId')?.toString() || (Date.now() + Math.random()).toString()) : undefined;
        
        const itemId = generateItemId(providerName, safeGet(service, 'id'), instanceId, selectedOptions);
        const existingItemIndex = state.items.findIndex(item => safeGet(item, 'id') === itemId);

        let newItems: CartItem[];
        if (existingItemIndex >= 0 && !forceNewInstance) {
          newItems = state.items.map((item, index) => 
            index === existingItemIndex 
              ? { ...item, quantity: safeGet(item, 'quantity', 0) + quantity }
              : item
          );
        } else {
          // Count existing instances for numbering
          const existingInstances = state.items.filter(item => 
            safeGet(item, 'providerName') === providerName && 
            safeGet(item, 'serviceId') === safeGet(service, 'id')
          ).length;

          const newItem: CartItem = {
            id: itemId,
            providerName: String(providerName || 'Unknown Provider'),
            ...(providerDisplayName ? { providerDisplayName } : {}),
            ...(providerSlug ? { providerSlug } : {}),
            ...(providerId ? { providerId } : {}),
            ...(initialPromoCode ? { initialPromoCode } : {}),
            providerImage: providerImage || null,
            providerService: String(providerService || 'General'),
            serviceName: String(safeGet(service, 'name', 'Unknown Service')),
            serviceDescription: String(safeGet(service, 'description', '')),
            price: Math.max(0, Number(safeGet(service, 'price', 0))),
            duration: String(safeGet(service, 'duration', '1 hour')),
            quantity: Math.max(1, Number(quantity)),
            selectedOptions: selectedOptions || {},
            serviceId: String(safeGet(service, 'id', '')),
            instanceId: instanceId,
            addedAt: new Date().toISOString(),
            serviceInstanceIndex: existingInstances + 1, // FIXED: Start from 1, increment by existing count
            addOns: safeGet(service, 'addOns', []),
            ...(selectedDate ? { selectedDate } : {}),
            ...(selectedTime ? { selectedTime } : {}),
            ...(notes ? { notes } : {}),
            ...(isDepositOnly ? { isDepositOnly } : {}),
            ...(bookingBatchId ? { bookingBatchId } : {}),
            ...(policySnapshot ? { policySnapshot } : {}),
            ...(emergencyRequest ? { emergencyRequest } : {}),
            ...(waitlistHold ? { waitlistHold } : {}),
            ...(beforeBooking ? { beforeBooking } : {})
          };
          // One cart line per held slot: a second tap on "Confirm & pay"
          // replaces the line rather than adding the same hold twice.
          newItems = waitlistHold
            ? [...state.items.filter(existing => existing.waitlistHold?.bookingId !== waitlistHold.bookingId), newItem]
            : [...state.items, newItem];
        }

        const totals = calculateTotals(newItems);
        return { ...state, items: newItems, ...totals };
      }

      case CartActionType.ADD_SERVICE_INSTANCE: {
        const { baseItem } = action.payload;
        if (!baseItem) return state;
        
        const instanceId = (Date.now() + Math.random()).toString();
        const itemId = generateItemId(
          safeGet(baseItem, 'providerName'), 
          safeGet(baseItem, 'serviceId'), 
          instanceId, 
          safeGet(baseItem, 'selectedOptions', {})
        );

        const existingInstances = state.items.filter(item => 
          safeGet(item, 'providerName') === safeGet(baseItem, 'providerName') && 
          safeGet(item, 'serviceId') === safeGet(baseItem, 'serviceId')
        ).length;

        const newItem: CartItem = {
          ...baseItem,
          id: itemId,
          instanceId: instanceId,
          quantity: 1,
          addedAt: new Date().toISOString(),
          serviceInstanceIndex: existingInstances + 1
        };

        const newItems = [...state.items, newItem];
        const totals = calculateTotals(newItems);
        return { ...state, items: newItems, ...totals };
      }

      case CartActionType.REMOVE_ITEM: {
        const { itemId } = action.payload;
        const newItems = state.items.filter(item => safeGet(item, 'id') !== itemId);
        
        // Renumber instances after removal
        const renumberedItems = newItems.map(item => {
          const sameServiceItems = newItems.filter(otherItem => 
            safeGet(otherItem, 'providerName') === safeGet(item, 'providerName') && 
            safeGet(otherItem, 'serviceId') === safeGet(item, 'serviceId')
          ).sort((a, b) => new Date(a.addedAt).getTime() - new Date(b.addedAt).getTime());
          
          const itemIndex = sameServiceItems.findIndex(otherItem => 
            safeGet(otherItem, 'id') === safeGet(item, 'id')
          );
          
          return { ...item, serviceInstanceIndex: itemIndex + 1 };
        });
        
        const totals = calculateTotals(renumberedItems);
        return { ...state, items: renumberedItems, ...totals };
      }

      case CartActionType.UPDATE_QUANTITY: {
        const { itemId, quantity } = action.payload;
        const safeQuantity = Math.max(0, Number(quantity || 0));
        
        if (safeQuantity <= 0) {
          const newItems = state.items.filter(item => safeGet(item, 'id') !== itemId);
          const totals = calculateTotals(newItems);
          return { ...state, items: newItems, ...totals };
        }

        const newItems = state.items.map(item =>
          safeGet(item, 'id') === itemId ? { ...item, quantity: safeQuantity } : item
        );
        const totals = calculateTotals(newItems);
        return { ...state, items: newItems, ...totals };
      }

      case CartActionType.UPDATE_ITEM: {
        const { itemId, updates } = action.payload;
        // Spread, not a merge that skips undefined: callers clear a field by
        // passing it explicitly as undefined (splitting an item out of a
        // group sends bookingBatchId: undefined), and that must overwrite.
        const newItems: CartItem[] = state.items.map(item => {
          if (safeGet(item, 'id') !== itemId) return item;
          // A held waitlist slot is one fixed time: nothing in the cart may
          // move it, group it or turn it into a request.
          if (item.waitlistHold) {
            const { selectedDate: _d, selectedTime: _t, emergencyRequest: _e, bookingBatchId: _b, ...allowed } = updates;
            return { ...item, ...allowed } as CartItem;
          }
          return { ...item, ...updates } as CartItem;
        });
        const totals = calculateTotals(newItems);
        return { ...state, items: newItems, ...totals };
      }

      case CartActionType.CLEAR_PROVIDER_ITEMS: {
        const { providerName } = action.payload;
        const newItems = state.items.filter(item => 
          safeGet(item, 'providerName') !== providerName
        );
        const totals = calculateTotals(newItems);
        return { ...state, items: newItems, ...totals };
      }

      case CartActionType.CLEAR_CART:
        return initialState;

      case CartActionType.HYDRATE: {
        const totals = calculateTotals(action.payload.items);
        return { ...state, items: action.payload.items, ...totals };
      }

      case CartActionType.CLEAR_ERROR:
        return { ...state, lastError: null };

      default:
        return state;
    }
  } catch (error) {
    logger.error('Cart reducer error:', error);
    // A plain reducer function has no access to the screen's dialog system —
    // surface the failure through state instead. CartScreen watches
    // `cartError` and shows it via its own showAlert/DialogHost, then calls
    // clearCartError() to reset this.
    return { ...state, lastError: tr('cart.context.updateFailed') };
  }
};

const CartContext = createContext<CartContextType | undefined>(undefined);

export const CartProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [state, dispatch] = useReducer(cartReducer, initialState);
  const memoizedTotals = useMemo(() => calculateTotals(state.items), [state.items]);

  // Restore any cart left over from before the app was closed/killed. Writes
  // are held off (via hydratedRef) until this finishes, so a fast app launch
  // can't overwrite the stored cart with the empty initialState first.
  const hydratedRef = useRef(false);
  useEffect(() => {
    (async () => {
      try {
        const stored = await storage.getItem<CartItem[]>(STORAGE_KEYS.CART_ITEMS);
        if (stored && stored.length > 0) {
          dispatch({ type: CartActionType.HYDRATE, payload: { items: stored } });
          // State is now populated, so it's safe to allow persistence — and it
          // must be on before the reconcile below, or the repaired/cleaned cart
          // wouldn't be saved and the cleanup (and its notice) would repeat every
          // launch until the user next changed the cart.
          hydratedRef.current = true;

          const unavailable: CartItem[] = [];

          // Repair or drop any stored item that lost its provider link while the
          // cart sat in storage (provider renamed, or the item predates
          // providerId). Each distinct provider is looked up once, all in
          // parallel — several items from one provider share the lookup.
          const providerIdByItem = new Map<string, string>();
          const lookupKey = (it: CartItem) => `${it.providerSlug ?? ''}|${it.providerName}`;
          const unlinked = stored.filter(it => !it.providerId);
          const lookups = new Map<string, CartItem>();
          unlinked.forEach(it => {
            if (!lookups.has(lookupKey(it))) lookups.set(lookupKey(it), it);
          });
          const resolvedByKey = new Map(
            await Promise.all(
              [...lookups].map(async ([key, it]) =>
                [key, await resolveCartItemProviderId(it).catch(() => null)] as const,
              ),
            ),
          );
          for (const it of stored) {
            if (it.providerId) {
              providerIdByItem.set(it.id, it.providerId);
              continue;
            }
            const resolvedId = resolvedByKey.get(lookupKey(it)) ?? null;
            if (resolvedId) {
              providerIdByItem.set(it.id, resolvedId);
              dispatch({ type: CartActionType.UPDATE_ITEM, payload: { itemId: it.id, updates: { providerId: resolvedId } } });
            } else {
              // No live provider matches this item at all — same outcome for
              // the client as one that went offline.
              unavailable.push(it);
            }
          }

          // A linked item is not proof the provider is still bookable: one who
          // went offline while the cart sat in storage stayed in it until
          // checkout, and tapping their logo opened a profile that couldn't
          // find them. One batched check for every provider in the cart. If
          // the check itself fails, keep everything — not knowing isn't the
          // same as being told they're gone.
          const linkedIds = [...new Set(providerIdByItem.values())];
          const liveIds = await getLiveProviderIds(linkedIds).catch((error: unknown) => {
            logger.warn('Could not check cart providers are still live:', error);
            return null;
          });
          if (liveIds) {
            unavailable.push(...offlineProviderItems(stored, providerIdByItem, liveIds));
          }

          // Tell the client and let them decide — a provider can be back
          // tomorrow, so nothing is taken out of the cart without asking.
          if (unavailable.length > 0) {
            const names = [...new Set(unavailable.map(it => it.providerDisplayName ?? it.providerName))];
            const many = names.length > 1;
            Alert.alert(
              tr('cart.context.unavailable.title'),
              tr(many ? 'cart.context.unavailable.several' : 'cart.context.unavailable.single', { names: names.join(', ') }),
              [
                { text: tr('cart.context.unavailable.keep'), style: 'cancel' },
                {
                  text: tr('cart.context.unavailable.remove'),
                  style: 'destructive',
                  onPress: () => unavailable.forEach(it =>
                    dispatch({ type: CartActionType.REMOVE_ITEM, payload: { itemId: it.id } })),
                },
              ],
            );
          }
        }
      } catch (error) {
        logger.error('Failed to restore cart:', error);
      } finally {
        hydratedRef.current = true;
      }
    })();
  }, []);

  useEffect(() => {
    if (!hydratedRef.current) return;
    // Before-booking answers can be about the client's health: they stay in
    // memory and are never written to the phone's storage.
    const stored = state.items.map(({ beforeBooking: _answers, ...item }) => item);
    storage.setItem(STORAGE_KEYS.CART_ITEMS, stored).catch(error => {
      logger.error('Failed to persist cart:', error);
    });
  }, [state.items]);
  
  const itemsByProvider = useMemo(() => {
    const grouped: Record<string, CartItem[]> = {};
    state.items.forEach(item => {
      const providerName = safeGet(item, 'providerName', 'Unknown Provider');
      if (!grouped[providerName]) {
        grouped[providerName] = [];
      }
      grouped[providerName].push(item);
    });
    
    Object.keys(grouped).forEach(provider => {
      grouped[provider]?.sort((a, b) => {
        const serviceNameA = safeGet(a, 'serviceName', '');
        const serviceNameB = safeGet(b, 'serviceName', '');
        if (serviceNameA !== serviceNameB) {
          return serviceNameA.localeCompare(serviceNameB);
        }
        return (safeGet(a, 'serviceInstanceIndex', 0)) - (safeGet(b, 'serviceInstanceIndex', 0));
      });
    });
    
    return grouped;
  }, [state.items]);

  const addToCart = useCallback((item: AddToCartParams) => {
    // Common path: the caller already has the provider's UUID — add instantly.
    if (item.providerId) {
      dispatch({ type: CartActionType.ADD_ITEM, payload: item });
      return;
    }
    // No providerId yet — resolve to a real provider BEFORE adding, so a cart
    // item can never reach checkout unlinked. If the provider genuinely can't be
    // found, don't add a dead item; tell the user gently instead.
    (async () => {
      const resolvedId = await resolveCartItemProviderId(item).catch(() => null);
      if (resolvedId) {
        dispatch({ type: CartActionType.ADD_ITEM, payload: { ...item, providerId: resolvedId } });
      } else {
        Alert.alert(
          tr('cart.context.providerUnavailableTitle'),
          tr('cart.context.providerUnavailable', { provider: item.providerDisplayName ?? item.providerName }),
        );
      }
    })();
  }, []);

  const addServiceInstance = useCallback((baseItem: CartItem) => {
    dispatch({ type: CartActionType.ADD_SERVICE_INSTANCE, payload: { baseItem } });
  }, []);

  const removeFromCart = useCallback((itemId: string) => {
    dispatch({ type: CartActionType.REMOVE_ITEM, payload: { itemId } });
  }, []);

  const updateQuantity = useCallback((itemId: string, quantity: number) => {
    dispatch({ type: CartActionType.UPDATE_QUANTITY, payload: { itemId, quantity } });
  }, []);

  const updateCartItem = useCallback((itemId: string, updates: CartItemUpdates) => {
    dispatch({ type: CartActionType.UPDATE_ITEM, payload: { itemId, updates } });
  }, []);

  const clearCart = useCallback(() => {
    dispatch({ type: CartActionType.CLEAR_CART });
  }, []);

  const clearCartError = useCallback(() => {
    dispatch({ type: CartActionType.CLEAR_ERROR });
  }, []);

  const clearProviderItems = useCallback((providerName: string) => {
    dispatch({ type: CartActionType.CLEAR_PROVIDER_ITEMS, payload: { providerName } });
  }, []);

  const getServiceInstances = useCallback((providerName: string, serviceId: string) => {
    return state.items.filter(item => 
      safeGet(item, 'providerName') === providerName && 
      safeGet(item, 'serviceId') === serviceId
    );
  }, [state.items]);

  const getServiceInstanceCount = useCallback((providerName: string, serviceId: string) => {
    return getServiceInstances(providerName, serviceId).length;
  }, [getServiceInstances]);

  const getProviderTotal = useCallback((providerName: string) => {
    return state.items
      .filter(item => safeGet(item, 'providerName') === providerName)
      .reduce((sum, item) => {
        const basePrice = safeGet(item, 'price', 0);
        const quantity = safeGet(item, 'quantity', 0);
        const addOnsTotal = (item.addOns || []).reduce((addOnSum, addOn) => {
          return addOnSum + Number(addOn.price || 0);
        }, 0);
        return sum + ((basePrice + addOnsTotal) * quantity);
      }, 0);
  }, [state.items]);

  const isItemInCart = useCallback((providerName: string, serviceId: string, selectedOptions: Record<string, any> = {}) => {
    const itemId = generateItemId(providerName, serviceId, undefined, selectedOptions);
    return state.items.some(item => safeGet(item, 'id') === itemId);
  }, [state.items]);

  const getItemQuantity = useCallback((providerName: string, serviceId: string, selectedOptions: Record<string, any> = {}) => {
    return state.items
      .filter(item => 
        safeGet(item, 'providerName') === providerName && 
        safeGet(item, 'serviceId') === serviceId
      )
      .reduce((sum, item) => sum + safeGet(item, 'quantity', 0), 0);
  }, [state.items]);

  const getTotalServiceInstances = useCallback(() => {
    const serviceGroups: Record<string, CartItem[]> = {};
    state.items.forEach(item => {
      const key = `${safeGet(item, 'providerName')}_${safeGet(item, 'serviceId')}`;
      if (!serviceGroups[key]) {
        serviceGroups[key] = [];
      }
      serviceGroups[key].push(item);
    });
    return Object.keys(serviceGroups).length;
  }, [state.items]);

  const getBookingSummary = useCallback((): BookingSummary => {
    const summary: BookingSummary = {
      totalProviders: Object.keys(itemsByProvider).length,
      totalServices: memoizedTotals.totalItems,
      totalInstances: getTotalServiceInstances(),
      providers: {}
    };

    Object.entries(itemsByProvider).forEach(([providerName, items]) => {
      const serviceGroups: Record<string, {
        serviceName: string;
        instances: CartItem[];
        totalPrice: number;
      }> = {};
      
      items.forEach(item => {
        const serviceId = safeGet(item, 'serviceId');
        if (!serviceGroups[serviceId]) {
          serviceGroups[serviceId] = {
            serviceName: safeGet(item, 'serviceName', 'Unknown Service'),
            instances: [],
            totalPrice: 0
          };
        }
        serviceGroups[serviceId].instances.push(item);
        
        const basePrice = safeGet(item, 'price', 0);
        const quantity = safeGet(item, 'quantity', 0);
        const addOnsTotal = (item.addOns || []).reduce((sum, addOn) => {
          return sum + Number(addOn.price || 0);
        }, 0);
        serviceGroups[serviceId].totalPrice += (basePrice + addOnsTotal) * quantity;
      });

      summary.providers[providerName] = {
        items,
        serviceGroups,
        total: getProviderTotal(providerName),
        serviceCount: Object.keys(serviceGroups).length,
        instanceCount: items.length
      };
    });

    return summary;
  }, [itemsByProvider, memoizedTotals.totalItems, getTotalServiceInstances, getProviderTotal]);

  const contextValue = useMemo((): CartContextType => ({
    items: state.items,
    totalItems: memoizedTotals.totalItems,
    totalPrice: memoizedTotals.totalPrice,
    cartError: state.lastError,
    clearCartError,
    addToCart,
    addServiceInstance,
    removeFromCart,
    updateQuantity,
    updateCartItem,
    clearCart,
    clearProviderItems,
    getItemsByProvider: () => itemsByProvider,
    getServiceInstances,
    getServiceInstanceCount,
    getProviderTotal,
    isItemInCart,
    getItemQuantity,
    getTotalServiceInstances,
    getBookingSummary
  }), [
    state.items,
    state.lastError,
    memoizedTotals,
    itemsByProvider,
    clearCartError,
    addToCart,
    addServiceInstance,
    removeFromCart,
    updateQuantity,
    updateCartItem,
    clearCart,
    clearProviderItems,
    getServiceInstances,
    getServiceInstanceCount,
    getProviderTotal,
    isItemInCart,
    getItemQuantity,
    getTotalServiceInstances,
    getBookingSummary
  ]);

  return (
    <CartContext.Provider value={contextValue}>
      {children}
    </CartContext.Provider>
  );
};

export const useCart = (): CartContextType => {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
};
