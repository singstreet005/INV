import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { Product, StockMovement, MovementType } from '../types';

interface Notification {
  message: string;
  type: 'success' | 'error' | 'info';
  id: number;
}

interface InventoryContextType {
  products: Product[];
  movements: StockMovement[];
  notifications: Notification[];
  addProduct: (product: Omit<Product, 'id' | 'lastUpdated'>) => void;
  updateProduct: (id: string, updates: Partial<Product>) => void;
  deleteProduct: (id: string) => void;
  registerMovement: (productId: string, type: MovementType, quantity: number, reason: string) => boolean;
  getLowStockProducts: () => Product[];
  exportData: () => string;
  importData: (jsonData: string) => boolean;
  removeNotification: (id: number) => void;
}

const InventoryContext = createContext<InventoryContextType | undefined>(undefined);

// Datos proporcionados por el usuario
const RAW_DATA = [
  { name: "Bio", format: "3 L", stock: 4 },
  { name: "Rommel Detergente Bebé", format: "3 L", stock: 7 },
  { name: "Rommel Detergente", format: "3 L", stock: 6 },
  { name: "Omo Ultra Power", format: "800 g", stock: 5 },
  { name: "Omo Ultra Power", format: "400 g", stock: 17 },
  { name: "Ariel Doble Power", format: "400 g", stock: 7 },
  { name: "Omo Concentrado", format: "400 g", stock: 19 },
  { name: "Ariel Concentrado Líquido", format: "1,8 L", stock: 7 },
  { name: "Fuzol Suavizante", format: "1 L", stock: 6 },
  { name: "Soft Suavizante", format: "1 L", stock: 4 },
  { name: "Downy Suavizante", format: "500 ml", stock: 9 },
  { name: "Downy Suavizante", format: "450 ml", stock: 4 },
  { name: "Winnex Removedor Manchas", format: "500 g", stock: 8 },
  { name: "Jabón Popeye", format: "175 g", stock: 15 },
  { name: "Detergente Líquido Popeye", format: "800 ml", stock: 4 },
  { name: "Excell Limpia Piso", format: "900 ml", stock: 6 },
  { name: "Removedor de Cera", format: "1 L", stock: 3 },
  { name: "Sapolio Limpia Inodoro", format: "500 ml", stock: 3 },
  { name: "Virginia Cera Líquida", format: "400 ml", stock: 9 },
  { name: "Excell Limpiador Piso Flotante", format: "900 ml", stock: 9 },
  { name: "Excell Removedor", format: "900 ml", stock: 10 },
  { name: "Excell Abrillantador", format: "900 ml", stock: 7 },
  { name: "Virginia Detergente de Ropa", format: "2,5 kg", stock: 2 },
  { name: "Winnex Detergente", format: "2,5 kg", stock: 12 },
  { name: "Guantes Domésticos Latex Brillex", format: "-", stock: 28 },
];

const generateSKU = (name: string, index: number) => {
  const prefix = name.substring(0, 3).toUpperCase().replace(/[^A-Z]/g, 'X');
  return `${prefix}-${String(index + 100).padStart(3, '0')}`;
};

const SAMPLE_PRODUCTS: Product[] = RAW_DATA.map((item, index) => ({
  id: crypto.randomUUID(),
  sku: generateSKU(item.name, index),
  name: item.name,
  description: item.format !== '-' ? `Formato: ${item.format}` : 'Sin formato específico',
  category: 'Limpieza',
  currentStock: item.stock,
  minStock: 5,
  price: 0,
  lastUpdated: new Date().toISOString()
}));

export const InventoryProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [products, setProducts] = useState<Product[]>(() => {
    try {
      const saved = localStorage.getItem('inventory_products_v2');
      return saved ? JSON.parse(saved) : SAMPLE_PRODUCTS;
    } catch (e) {
      return SAMPLE_PRODUCTS;
    }
  });

  const [movements, setMovements] = useState<StockMovement[]>(() => {
    try {
      const saved = localStorage.getItem('inventory_movements_v2');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  const [notifications, setNotifications] = useState<Notification[]>([]);

  useEffect(() => {
    localStorage.setItem('inventory_products_v2', JSON.stringify(products));
  }, [products]);

  useEffect(() => {
    localStorage.setItem('inventory_movements_v2', JSON.stringify(movements));
  }, [movements]);

  const showNotification = (message: string, type: 'success' | 'error' | 'info') => {
    const id = Date.now();
    setNotifications(prev => [...prev, { message, type, id }]);
    setTimeout(() => {
      setNotifications(prev => prev.filter(n => n.id !== id));
    }, 3000);
  };

  const removeNotification = (id: number) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
  };

  const addProduct = (productData: Omit<Product, 'id' | 'lastUpdated'>) => {
    const newProduct: Product = {
      ...productData,
      id: crypto.randomUUID(),
      lastUpdated: new Date().toISOString(),
    };
    setProducts(prev => [newProduct, ...prev]);
    showNotification(`Producto "${newProduct.name}" agregado`, 'success');
  };

  const updateProduct = (id: string, updates: Partial<Product>) => {
    setProducts(prev => prev.map(p => p.id === id ? { ...p, ...updates, lastUpdated: new Date().toISOString() } : p));
    showNotification('Producto actualizado correctamente', 'success');
  };

  const deleteProduct = (id: string) => {
    setProducts(prev => prev.filter(p => p.id !== id));
    showNotification('Producto eliminado', 'info');
  };

  const registerMovement = (productId: string, type: MovementType, quantity: number, reason: string): boolean => {
    const product = products.find(p => p.id === productId);
    if (!product) {
      showNotification('Error: Producto no encontrado', 'error');
      return false;
    }

    if (quantity <= 0) {
      showNotification('La cantidad debe ser mayor a 0', 'error');
      return false;
    }

    let newStock = product.currentStock;
    if (type === MovementType.ENTRY) newStock += quantity;
    if (type === MovementType.EXIT) {
      if (product.currentStock < quantity) {
        showNotification(`Error: Stock insuficiente. Disponible: ${product.currentStock}`, 'error');
        return false;
      }
      newStock = Math.max(0, newStock - quantity);
    }
    if (type === MovementType.ADJUSTMENT) newStock = quantity;

    // Update product stock without triggering the generic "Product Updated" notification
    setProducts(prev => prev.map(p => p.id === productId ? { ...p, currentStock: newStock, lastUpdated: new Date().toISOString() } : p));

    const movement: StockMovement = {
      id: crypto.randomUUID(),
      productId,
      productName: product.name,
      type,
      quantity,
      date: new Date().toISOString(),
      reason
    };

    setMovements(prev => [movement, ...prev]);
    showNotification(`Movimiento registrado: ${type === MovementType.ENTRY ? '+' : type === MovementType.EXIT ? '-' : '='}${quantity} ${product.name}`, 'success');
    return true;
  };

  const getLowStockProducts = () => products.filter(p => p.currentStock <= p.minStock);

  const exportData = () => {
    return JSON.stringify({ products, movements });
  };

  const importData = (jsonData: string) => {
    try {
      const data = JSON.parse(jsonData);
      if (data.products && Array.isArray(data.products)) {
        setProducts(data.products);
      }
      if (data.movements && Array.isArray(data.movements)) {
        setMovements(data.movements);
      }
      showNotification('Base de datos importada exitosamente', 'success');
      return true;
    } catch (e) {
      console.error("Error importing data", e);
      showNotification('Error al importar archivo', 'error');
      return false;
    }
  };

  return (
    <InventoryContext.Provider value={{
      products,
      movements,
      notifications,
      addProduct,
      updateProduct,
      deleteProduct,
      registerMovement,
      getLowStockProducts,
      exportData,
      importData,
      removeNotification
    }}>
      {children}
    </InventoryContext.Provider>
  );
};

export const useInventory = () => {
  const context = useContext(InventoryContext);
  if (!context) throw new Error("useInventory must be used within an InventoryProvider");
  return context;
};