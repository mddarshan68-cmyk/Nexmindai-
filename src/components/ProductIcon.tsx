import React from 'react';
import {
  Brain,
  Code2,
  Compass,
  Feather,
  NotebookText,
  Palette,
  Sigma,
} from 'lucide-react';
import type { ProductId } from '../types';

interface ProductIconProps {
  productId: ProductId;
  className?: string;
}

export const ProductIcon: React.FC<ProductIconProps> = ({ productId, className = 'w-5 h-5' }) => {
  switch (productId) {
    case 'nex2':
      return <Compass className={className} />;
    case 'coders':
      return <Code2 className={className} />;
    case 'think':
      return <Brain className={className} />;
    case 'art':
      return <Palette className={className} />;
    case 'maths':
      return <Sigma className={className} />;
    case 'notes':
      return <NotebookText className={className} />;
    case 'creators':
      return <Feather className={className} />;
  }
};
