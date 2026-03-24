import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ReactNode } from 'react';
import type { Product } from '../api/products';
import { syncCartToServer } from '../api/cart';
import { useAuth } from './AuthContext';

export interface CartItem {
  product: Product;
  quantity: number;
}

interface CartContextValue {
  items: CartItem[];
  totalQuantity: number;
  totalAmount: number;
  addToCart: (product: Product, quantity?: number) => void;
  removeFromCart: (productId: number) => void;
  updateQuantity: (productId: number, quantity: number) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);

const STORAGE_PREFIX = 'cart_v1_user_';

function getStorageKey(userId: number) {
  return `${STORAGE_PREFIX}${userId}`;
}

function loadCartForUser(userId: number | null | undefined): CartItem[] {
  if (typeof window === 'undefined') return [];
  if (!userId) return [];
  try {
    const raw = window.localStorage.getItem(getStorageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch {
    return [];
  }
}

const SYNC_DEBOUNCE_MS = 600;

export function CartProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [items, setItems] = useState<CartItem[]>([]);
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Load cart whenever the authenticated user changes
  useEffect(() => {
    if (!user) {
      setItems([]);
      return;
    }
    setItems(loadCartForUser(user.id));
  }, [user?.id]);

  useEffect(() => {
    if (!user) return;
    try {
      window.localStorage.setItem(getStorageKey(user.id), JSON.stringify(items));
    } catch {
      // ignore storage errors
    }
  }, [items, user?.id]);

  useEffect(() => {
    if (!user) {
      if (syncTimerRef.current) {
        clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }
      return;
    }

    const payload = items.map((i) => ({
      productId: i.product.id,
      quantity: i.quantity,
    }));

    if (syncTimerRef.current) {
      clearTimeout(syncTimerRef.current);
    }
    syncTimerRef.current = setTimeout(() => {
      syncTimerRef.current = null;
      void syncCartToServer(payload).catch(() => {
        /* offline / guest edge cases — cart still works locally */
      });
    }, SYNC_DEBOUNCE_MS);

    return () => {
      if (syncTimerRef.current) {
        clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }
    };
  }, [items, user]);

  function addToCart(product: Product, quantity = 1) {
    if (!user) {
      return;
    }
    setItems((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.product.id === product.id
            ? { ...item, quantity: item.quantity + quantity }
            : item,
        );
      }
      return [...prev, { product, quantity }];
    });
  }

  function removeFromCart(productId: number) {
    if (!user) {
      return;
    }
    setItems((prev) => prev.filter((item) => item.product.id !== productId));
  }

  function updateQuantity(productId: number, quantity: number) {
    if (!user) {
      return;
    }
    if (quantity <= 0) {
      removeFromCart(productId);
      return;
    }
    setItems((prev) =>
      prev.map((item) =>
        item.product.id === productId ? { ...item, quantity } : item,
      ),
    );
  }

  function clearCart() {
    setItems([]);
  }

  const { totalQuantity, totalAmount } = useMemo(() => {
    let qty = 0;
    let total = 0;
    for (const item of items) {
      qty += item.quantity;
      total += item.quantity * Number(Number(item.product.price) % 1 === 0 ? Number(item.product.price) : Number(item.product.price).toFixed(2));
    }
    return { totalQuantity: qty, totalAmount: total };
  }, [items]);

  const value: CartContextValue = {
    items,
    totalQuantity,
    totalAmount,
    addToCart,
    removeFromCart,
    updateQuantity,
    clearCart,
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within CartProvider');
  }
  return ctx;
}

