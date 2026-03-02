import { useContext } from 'react';
import { MotivationContext } from '../contexts/MotivationContext';

export const useMotivation = () => {
  const context = useContext(MotivationContext);
  if (context === undefined) {
    throw new Error('useMotivation must be used within a MotivationProvider');
  }
  return context;
};
