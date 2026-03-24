import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import axiosInstance from '../lib/axios';
import toast from 'react-hot-toast';

const useCartStore = create(
  persist(
    (set, get) => ({
      cart: { items: [], totalItems: 0, totalPrice: 0 },
      isLoading: false,
      isCartOpen: false,

      fetchCart: async () => {
        set({ isLoading: true });
        try {
          const response = await axiosInstance.get('/cart');
          set({ cart: response.data.cart, isLoading: false });
        } catch (error) {
          set({ isLoading: false });
          console.error('Error fetching cart:', error);
        }
      },

      addToCart: async (productId, quantity = 1) => {
        set({ isLoading: true });
        try {
          const response = await axiosInstance.post('/cart/add', { productId, quantity });
          set({ cart: response.data.cart, isLoading: false });
          toast.success('Added to cart');
          return { success: true };
        } catch (error) {
          set({ isLoading: false });
          return { success: false, error: error.response?.data?.message };
        }
      },

      updateItemQuantity: async (productId, quantity) => {
        set({ isLoading: true });
        try {
          const response = await axiosInstance.put(`/cart/item/${productId}`, { quantity });
          set({ cart: response.data.cart, isLoading: false });
        } catch (error) {
          set({ isLoading: false });
          toast.error('Failed to update quantity');
        }
      },

      removeFromCart: async (productId) => {
        set({ isLoading: true });
        try {
          const response = await axiosInstance.delete(`/cart/item/${productId}`);
          set({ cart: response.data.cart, isLoading: false });
          toast.success('Removed from cart');
        } catch (error) {
          set({ isLoading: false });
          toast.error('Failed to remove item');
        }
      },

      clearCart: async () => {
        set({ isLoading: true });
        try {
          const response = await axiosInstance.delete('/cart/clear');
          set({ cart: response.data.cart, isLoading: false });
          toast.success('Cart cleared');
        } catch (error) {
          set({ isLoading: false });
          toast.error('Failed to clear cart');
        }
      },

      applyCoupon: async (couponCode) => {
        set({ isLoading: true });
        try {
          const response = await axiosInstance.post('/cart/coupon', { couponCode });
          set({ cart: response.data.cart, isLoading: false });
          toast.success('Coupon applied successfully');
          return { success: true };
        } catch (error) {
          set({ isLoading: false });
          return { success: false, error: error.response?.data?.message };
        }
      },

      setCartOpen: (isOpen) => set({ isCartOpen: isOpen }),
      toggleCart: () => set((state) => ({ isCartOpen: !state.isCartOpen })),
    }),
    {
      name: 'cart-storage',
      partialize: (state) => ({ cart: state.cart }),
    }
  )
);

export default useCartStore;