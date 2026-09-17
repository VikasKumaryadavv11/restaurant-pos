import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { api } from '../../services/api';

type GroceryItem = {
  id: string;
  name: string;
  category: string;
  unit: 'Kg' | 'Litre' | 'Packet' | 'Piece';
  pricePerUnit: number;
  image: string;
};

const groceryProducts: GroceryItem[] = [
  { id: 'potato', name: 'Potato', category: 'Vegetables', unit: 'Kg', pricePerUnit: 38, image: 'https://images.unsplash.com/photo-1518977676601-b53f82aba655?auto=format&fit=crop&w=1200&q=80' },
  { id: 'onion', name: 'Onion', category: 'Vegetables', unit: 'Kg', pricePerUnit: 42, image: 'https://images.unsplash.com/photo-1502741338009-cac2772e18bc?auto=format&fit=crop&w=1200&q=80' },
  { id: 'tomato', name: 'Tomato', category: 'Vegetables', unit: 'Kg', pricePerUnit: 35, image: 'https://images.unsplash.com/photo-1546094096-0df4bcaaa337?auto=format&fit=crop&w=1200&q=80' },
  { id: 'cabbage', name: 'Cabbage', category: 'Vegetables', unit: 'Piece', pricePerUnit: 28, image: 'https://images.unsplash.com/photo-1598170845058-32b9d6a5da37?auto=format&fit=crop&w=1200&q=80' },
  { id: 'cauliflower', name: 'Cauliflower', category: 'Vegetables', unit: 'Piece', pricePerUnit: 55, image: 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=1200&q=80' },
  { id: 'carrot', name: 'Carrot', category: 'Vegetables', unit: 'Kg', pricePerUnit: 60, image: 'https://images.unsplash.com/photo-1447175008436-054170c2e979?auto=format&fit=crop&w=1200&q=80' },
  { id: 'green-chilli', name: 'Green Chilli', category: 'Vegetables', unit: 'Kg', pricePerUnit: 68, image: 'https://images.unsplash.com/photo-1587834377411-8da5f4f387f3?auto=format&fit=crop&w=1200&q=80' },
  { id: 'capsicum', name: 'Capsicum', category: 'Vegetables', unit: 'Kg', pricePerUnit: 85, image: 'https://images.unsplash.com/photo-1563565375-f3fdfdbefa83?auto=format&fit=crop&w=1200&q=80' },
  { id: 'garlic', name: 'Garlic', category: 'Vegetables', unit: 'Kg', pricePerUnit: 110, image: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=1200&q=80' },
  { id: 'ginger', name: 'Ginger', category: 'Vegetables', unit: 'Kg', pricePerUnit: 90, image: 'https://images.unsplash.com/photo-1601493700631-2b16ec4b4716?auto=format&fit=crop&w=1200&q=80' },
  { id: 'cucumber', name: 'Cucumber', category: 'Vegetables', unit: 'Piece', pricePerUnit: 22, image: 'https://images.unsplash.com/photo-1449300079323-02e209d1a9f6?auto=format&fit=crop&w=1200&q=80' },
  { id: 'brinjal', name: 'Brinjal', category: 'Vegetables', unit: 'Kg', pricePerUnit: 54, image: 'https://images.unsplash.com/photo-1578909196400-59f8f8156a05?auto=format&fit=crop&w=1200&q=80' },
  { id: 'spinach', name: 'Spinach', category: 'Vegetables', unit: 'Kg', pricePerUnit: 32, image: 'https://images.unsplash.com/photo-1576045057995-568f588f82fb?auto=format&fit=crop&w=1200&q=80' },
  { id: 'coriander', name: 'Coriander', category: 'Vegetables', unit: 'Piece', pricePerUnit: 12, image: 'https://images.unsplash.com/photo-1488459716781-31db52582fe9?auto=format&fit=crop&w=1200&q=80' },
  { id: 'lemon', name: 'Lemon', category: 'Vegetables', unit: 'Piece', pricePerUnit: 8, image: 'https://images.unsplash.com/photo-1590502593747-42a996133562?auto=format&fit=crop&w=1200&q=80' },
  { id: 'banana', name: 'Banana', category: 'Fruits', unit: 'Piece', pricePerUnit: 56, image: 'https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?auto=format&fit=crop&w=1200&q=80' },
  { id: 'apple', name: 'Apple', category: 'Fruits', unit: 'Kg', pricePerUnit: 170, image: 'https://images.unsplash.com/photo-1567306226416-28f0efdc88ce?auto=format&fit=crop&w=1200&q=80' },
  { id: 'orange', name: 'Orange', category: 'Fruits', unit: 'Kg', pricePerUnit: 95, image: 'https://images.unsplash.com/photo-1547514701-42782101795e?auto=format&fit=crop&w=1200&q=80' },
  { id: 'papaya', name: 'Papaya', category: 'Fruits', unit: 'Piece', pricePerUnit: 48, image: 'https://images.unsplash.com/photo-1519996521430-02b1f7a4bd8d?auto=format&fit=crop&w=1200&q=80' },
  { id: 'milk', name: 'Milk', category: 'Dairy', unit: 'Litre', pricePerUnit: 62, image: 'https://images.unsplash.com/photo-1550583724-b2692b85b150?auto=format&fit=crop&w=1200&q=80' },
  { id: 'curd', name: 'Curd', category: 'Dairy', unit: 'Litre', pricePerUnit: 70, image: 'https://images.unsplash.com/photo-1488477181946-6428a0291777?auto=format&fit=crop&w=1200&q=80' },
  { id: 'butter', name: 'Butter', category: 'Dairy', unit: 'Piece', pricePerUnit: 58, image: 'https://images.unsplash.com/photo-1563636619-e9143da7973b?auto=format&fit=crop&w=1200&q=80' },
  { id: 'paneer', name: 'Paneer', category: 'Dairy', unit: 'Piece', pricePerUnit: 112, image: 'https://images.unsplash.com/photo-1631452180519-c014fe946bc7?auto=format&fit=crop&w=1200&q=80' },
  { id: 'cheese', name: 'Cheese', category: 'Dairy', unit: 'Piece', pricePerUnit: 140, image: 'https://images.unsplash.com/photo-1486297678162-eb2a19b0a32d?auto=format&fit=crop&w=1200&q=80' },
  { id: 'chicken', name: 'Chicken', category: 'Meat', unit: 'Kg', pricePerUnit: 230, image: 'https://images.unsplash.com/photo-1604503468506-a8da13d82791?auto=format&fit=crop&w=1200&q=80' },
  { id: 'mutton', name: 'Mutton', category: 'Meat', unit: 'Kg', pricePerUnit: 760, image: 'https://images.unsplash.com/photo-1607623814075-e51df1b7f0be?auto=format&fit=crop&w=1200&q=80' },
  { id: 'fish', name: 'Fish', category: 'Meat', unit: 'Kg', pricePerUnit: 260, image: 'https://images.unsplash.com/photo-1559847844-5315695dadae?auto=format&fit=crop&w=1200&q=80' },
  { id: 'eggs', name: 'Eggs', category: 'Meat', unit: 'Piece', pricePerUnit: 8, image: 'https://images.unsplash.com/photo-1506976785307-8732e7896d24?auto=format&fit=crop&w=1200&q=80' },
  { id: 'rice', name: 'Rice', category: 'Grains', unit: 'Kg', pricePerUnit: 54, image: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=1200&q=80' },
  { id: 'wheat-flour', name: 'Wheat Flour', category: 'Grains', unit: 'Kg', pricePerUnit: 42, image: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=1200&q=80' },
  { id: 'maida', name: 'Maida', category: 'Grains', unit: 'Kg', pricePerUnit: 46, image: 'https://images.unsplash.com/photo-1517433670267-08bbd4be890f?auto=format&fit=crop&w=1200&q=80' },
  { id: 'dal', name: 'Dal', category: 'Grains', unit: 'Kg', pricePerUnit: 110, image: 'https://images.unsplash.com/photo-1589302168068-964664d93dc0?auto=format&fit=crop&w=1200&q=80' },
  { id: 'sugar', name: 'Sugar', category: 'Grains', unit: 'Kg', pricePerUnit: 48, image: 'https://images.unsplash.com/photo-1519864600265-abb23847ef2c?auto=format&fit=crop&w=1200&q=80' },
  { id: 'salt', name: 'Salt', category: 'Grains', unit: 'Kg', pricePerUnit: 26, image: 'https://images.unsplash.com/photo-1582515073490-39981397c445?auto=format&fit=crop&w=1200&q=80' },
  { id: 'mustard-oil', name: 'Mustard Oil', category: 'Oil & Spices', unit: 'Litre', pricePerUnit: 165, image: 'https://images.unsplash.com/photo-1615485290382-441e4d049cb5?auto=format&fit=crop&w=1200&q=80' },
  { id: 'refined-oil', name: 'Refined Oil', category: 'Oil & Spices', unit: 'Litre', pricePerUnit: 170, image: 'https://images.unsplash.com/photo-1615485290382-441e4d049cb5?auto=format&fit=crop&w=1200&q=80' },
  { id: 'turmeric', name: 'Turmeric', category: 'Oil & Spices', unit: 'Packet', pricePerUnit: 48, image: 'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?auto=format&fit=crop&w=1200&q=80' },
  { id: 'red-chilli-powder', name: 'Red Chilli Powder', category: 'Oil & Spices', unit: 'Packet', pricePerUnit: 64, image: 'https://images.unsplash.com/photo-1592194996308-7b43878e84a6?auto=format&fit=crop&w=1200&q=80' },
  { id: 'coriander-powder', name: 'Coriander Powder', category: 'Oil & Spices', unit: 'Packet', pricePerUnit: 52, image: 'https://images.unsplash.com/photo-1615485290382-441e4d049cb5?auto=format&fit=crop&w=1200&q=80' },
  { id: 'garam-masala', name: 'Garam Masala', category: 'Oil & Spices', unit: 'Packet', pricePerUnit: 65, image: 'https://images.unsplash.com/photo-1615485290382-441e4d049cb5?auto=format&fit=crop&w=1200&q=80' },
  { id: 'cumin', name: 'Cumin', category: 'Oil & Spices', unit: 'Packet', pricePerUnit: 54, image: 'https://images.unsplash.com/photo-1615485290382-441e4d049cb5?auto=format&fit=crop&w=1200&q=80' },
  { id: 'black-pepper', name: 'Black Pepper', category: 'Oil & Spices', unit: 'Packet', pricePerUnit: 85, image: 'https://images.unsplash.com/photo-1625480493020-8a1812cf2f78?auto=format&fit=crop&w=1200&q=80' },
  { id: 'tea', name: 'Tea', category: 'Beverages', unit: 'Packet', pricePerUnit: 120, image: 'https://images.unsplash.com/photo-1515823064-d6e0c04616a7?auto=format&fit=crop&w=1200&q=80' },
  { id: 'coffee', name: 'Coffee', category: 'Beverages', unit: 'Packet', pricePerUnit: 200, image: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1200&q=80' },
  { id: 'cold-drinks', name: 'Cold Drinks', category: 'Beverages', unit: 'Piece', pricePerUnit: 55, image: 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?auto=format&fit=crop&w=1200&q=80' },
  { id: 'packaged-water', name: 'Packaged Water', category: 'Beverages', unit: 'Piece', pricePerUnit: 22, image: 'https://images.unsplash.com/photo-1548839140-29a749e1cf4d?auto=format&fit=crop&w=1200&q=80' },
  { id: 'sauce', name: 'Sauce', category: 'Other', unit: 'Piece', pricePerUnit: 94, image: 'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=1200&q=80' },
  { id: 'ketchup', name: 'Ketchup', category: 'Other', unit: 'Piece', pricePerUnit: 92, image: 'https://images.unsplash.com/photo-1612438214708-f428a707dd4e?auto=format&fit=crop&w=1200&q=80' },
  { id: 'mayonnaise', name: 'Mayonnaise', category: 'Other', unit: 'Piece', pricePerUnit: 105, image: 'https://images.unsplash.com/photo-1575783970733-1aaedde1db74?auto=format&fit=crop&w=1200&q=80' },
];

const quickPurchaseData = groceryProducts.map((item) => ({
  ...item,
  quantity: 1,
  purchaseDate: new Date().toISOString().slice(0, 10),
}));

export default function QuickGroceryPurchasePage() {
  const [selectedItem, setSelectedItem] = useState<GroceryItem | null>(null);
  const [quantity, setQuantity] = useState<number>(1);
  const [purchaseDate, setPurchaseDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [saving, setSaving] = useState(false);

  const totals = useMemo(() => {
    return quickPurchaseData.reduce((sum, item) => sum + item.pricePerUnit * item.quantity, 0);
  }, []);

  const openPopup = (item: GroceryItem) => {
    setSelectedItem(item);
    setQuantity(1);
    setPurchaseDate(new Date().toISOString().slice(0, 10));
  };

  const totalAmount = Number((selectedItem?.pricePerUnit ?? 0) * quantity).toFixed(2);

  const saveQuickPurchase = async () => {
    if (!selectedItem) return;

    const payload = new FormData();
    payload.append('productName', selectedItem.name);
    payload.append('category', selectedItem.category);
    payload.append('supplierName', 'Quick Grocery Purchase');
    payload.append('purchaseDate', purchaseDate);
    payload.append('quantity', String(quantity));
    payload.append('unit', selectedItem.unit);
    payload.append('pricePerUnit', String(selectedItem.pricePerUnit));
    payload.append('paymentMethod', 'CASH');
    payload.append('notes', 'Quick Grocery Purchase List');

    setSaving(true);
    try {
      await api.post('/purchases', payload, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success(`${selectedItem.name} saved to Purchase Register`);
      setSelectedItem(null);
    } catch (error: any) {
      toast.error(error?.response?.data?.message ?? 'Unable to save quick purchase');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="quick-grocery-shell">
      <div className="quick-grocery-hero glass-card">
        <div>
          <p className="eyebrow">Quick Grocery Purchase</p>
          <h1>Premium daily staples list</h1>
          <p className="quick-grocery-subcopy">Tap any real product to create a quick grocery purchase record with instant quantity and cost capture.</p>
        </div>
        <div className="quick-grocery-total glass-card-sm">
          <span>Today’s Preview</span>
          <strong>₹{totals.toFixed(2)}</strong>
        </div>
      </div>

      <div className="quick-grocery-grid">
        {groceryProducts.map((item) => (
          <button key={item.id} className="quick-grocery-card glass-card" onClick={() => openPopup(item)}>
            <div className="quick-grocery-image-wrap">
              <img src={item.image} alt={item.name} className="quick-grocery-image" loading="lazy" />
            </div>
            <div className="quick-grocery-card-body">
              <div className="quick-grocery-card-title">{item.name}</div>
              <div className="quick-grocery-card-meta">{item.category}</div>
              <div className="quick-grocery-card-price">₹{item.pricePerUnit} / {item.unit}</div>
            </div>
          </button>
        ))}
      </div>

      {selectedItem && (
        <div className="quick-grocery-modal-backdrop" onClick={() => setSelectedItem(null)}>
          <div className="quick-grocery-modal glass-card" onClick={(e) => e.stopPropagation()}>
            <div className="quick-grocery-modal-image-wrap">
              <img src={selectedItem.image} alt={selectedItem.name} className="quick-grocery-modal-image" />
            </div>
            <div className="quick-grocery-modal-body">
              <div className="quick-grocery-modal-title">{selectedItem.name}</div>
              <div className="quick-grocery-field">
                <label>Quantity</label>
                <input type="number" min="1" value={quantity} onChange={(e) => setQuantity(Number(e.target.value) || 1)} className="field-input" />
              </div>
              <div className="quick-grocery-field">
                <label>Unit</label>
                <select value={selectedItem.unit} className="field-input" disabled>
                  <option>{selectedItem.unit}</option>
                </select>
              </div>
              <div className="quick-grocery-field">
                <label>Total Amount</label>
                <div className="field-input total-pill">₹{totalAmount}</div>
              </div>
              <div className="quick-grocery-field">
                <label>Purchase Date</label>
                <input type="date" value={purchaseDate} onChange={(e) => setPurchaseDate(e.target.value)} className="field-input" />
              </div>
              <button className="btn-primary" onClick={saveQuickPurchase} disabled={saving}>
                {saving ? 'Saving...' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
