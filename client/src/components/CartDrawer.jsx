import { X } from 'lucide-react';
import useCartStore from '../store/cartStore';

const CartDrawer = () => {
  const { isCartOpen, setCartOpen, cart } = useCartStore();

  if (!isCartOpen) return null;

  return (
    <>
      <div className="fixed inset-0 bg-black bg-opacity-50 z-40" onClick={() => setCartOpen(false)} />
      <div className="fixed right-0 top-0 h-full w-96 bg-white shadow-lg z-50 transform transition-transform">
        <div className="p-4 border-b flex justify-between items-center">
          <h2 className="text-xl font-bold">Shopping Cart</h2>
          <button onClick={() => setCartOpen(false)}>
            <X className="h-6 w-6" />
          </button>
        </div>
        <div className="p-4">
          {cart.items.length === 0 ? (
            <p className="text-gray-500 text-center">Your cart is empty</p>
          ) : (
            <div className="space-y-4">
              {/* Cart items would be mapped here */}
            </div>
          )}
        </div>
      </div>
    </>
  );
};

export default CartDrawer;