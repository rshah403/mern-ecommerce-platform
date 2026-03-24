import { motion } from 'framer-motion';
import { ArrowRight, Star, Truck, Shield, CreditCard } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import axiosInstance from '../lib/axios';

const HomePage = () => {
  const { data: featuredProducts, isLoading } = useQuery({
    queryKey: ['featured-products'],
    queryFn: async () => {
      const response = await axiosInstance.get('/products/featured');
      return response.data.products;
    },
  });

  return (
    <div className="space-y-12">
      <section className="relative bg-gradient-to-r from-primary-600 to-primary-800 text-white rounded-2xl p-12 overflow-hidden">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="relative z-10 max-w-2xl"
        >
          <h1 className="text-5xl font-bold mb-4">
            Welcome to ShopHub
          </h1>
          <p className="text-xl mb-8 text-primary-100">
            Discover amazing products at unbeatable prices. Shop the latest trends with confidence.
          </p>
          <Link to="/products" className="inline-flex items-center bg-white text-primary-600 px-6 py-3 rounded-lg font-semibold hover:bg-gray-100 transition-colors">
            Shop Now
            <ArrowRight className="ml-2 h-5 w-5" />
          </Link>
        </motion.div>
        <div className="absolute top-0 right-0 w-96 h-96 bg-primary-500 rounded-full blur-3xl opacity-20" />
      </section>

      <section className="grid md:grid-cols-3 gap-6">
        {[
          { icon: Truck, title: 'Free Shipping', desc: 'On orders over $100' },
          { icon: Shield, title: 'Secure Payment', desc: '100% secure transactions' },
          { icon: CreditCard, title: 'Easy Returns', desc: '30-day return policy' },
        ].map((feature, index) => (
          <motion.div
            key={index}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
            className="card flex items-center space-x-4"
          >
            <feature.icon className="h-12 w-12 text-primary-600 flex-shrink-0" />
            <div>
              <h3 className="font-semibold text-gray-900">{feature.title}</h3>
              <p className="text-gray-600">{feature.desc}</p>
            </div>
          </motion.div>
        ))}
      </section>

      <section>
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-3xl font-bold text-gray-900">Featured Products</h2>
          <Link to="/products" className="text-primary-600 hover:text-primary-700 font-semibold">
            View All →
          </Link>
        </div>

        {isLoading ? (
          <div className="grid md:grid-cols-4 gap-6">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="card animate-pulse">
                <div className="bg-gray-200 h-48 rounded-lg mb-4" />
                <div className="h-4 bg-gray-200 rounded mb-2" />
                <div className="h-4 bg-gray-200 rounded w-2/3" />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid md:grid-cols-4 gap-6">
            {featuredProducts?.map((product) => (
              <Link
                key={product._id}
                to={`/products/${product._id}`}
                className="card group"
              >
                <div className="aspect-square bg-gray-100 rounded-lg mb-4 overflow-hidden">
                  <img
                    src={product.images[0]?.url || '/placeholder.png'}
                    alt={product.name}
                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
                  />
                </div>
                <h3 className="font-semibold text-gray-900 mb-1">{product.name}</h3>
                <div className="flex items-center justify-between">
                  <span className="text-xl font-bold text-primary-600">${product.price}</span>
                  <div className="flex items-center text-yellow-500">
                    <Star className="h-4 w-4 fill-current" />
                    <span className="ml-1 text-sm text-gray-600">{product.averageRating || 0}</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

export default HomePage;