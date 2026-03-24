import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import axiosInstance from '../lib/axios';
import toast from 'react-hot-toast';

const useAuthStore = create(
  persist(
    (set, get) => ({
      user: null,
      isAuthenticated: false,
      isLoading: false,

      signUp: async (userData) => {
        set({ isLoading: true });
        try {
          const response = await axiosInstance.post('/auth/signup', userData);
          const { user, accessToken } = response.data;

          localStorage.setItem('accessToken', accessToken);
          set({ user, isAuthenticated: true, isLoading: false });
          toast.success('Registration successful!');

          return { success: true };
        } catch (error) {
          set({ isLoading: false });
          return { success: false, error: error.response?.data?.message };
        }
      },

      signIn: async (credentials) => {
        set({ isLoading: true });
        try {
          const response = await axiosInstance.post('/auth/signin', credentials);
          const { user, accessToken } = response.data;

          localStorage.setItem('accessToken', accessToken);
          set({ user, isAuthenticated: true, isLoading: false });
          toast.success('Welcome back!');

          return { success: true };
        } catch (error) {
          set({ isLoading: false });
          return { success: false, error: error.response?.data?.message };
        }
      },

      signOut: async () => {
        try {
          await axiosInstance.post('/auth/signout');
          localStorage.removeItem('accessToken');
          set({ user: null, isAuthenticated: false });
          toast.success('Signed out successfully');
        } catch (error) {
          localStorage.removeItem('accessToken');
          set({ user: null, isAuthenticated: false });
        }
      },

      fetchUser: async () => {
        const token = localStorage.getItem('accessToken');
        if (!token) {
          set({ user: null, isAuthenticated: false });
          return;
        }

        try {
          const response = await axiosInstance.get('/auth/me');
          set({ user: response.data.user, isAuthenticated: true });
        } catch (error) {
          localStorage.removeItem('accessToken');
          set({ user: null, isAuthenticated: false });
        }
      },

      updateProfile: async (profileData) => {
        try {
          const response = await axiosInstance.put('/users/profile', profileData);
          set({ user: response.data.user });
          toast.success('Profile updated successfully');
          return { success: true };
        } catch (error) {
          return { success: false, error: error.response?.data?.message };
        }
      }
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({ user: state.user, isAuthenticated: state.isAuthenticated }),
    }
  )
);

export default useAuthStore;