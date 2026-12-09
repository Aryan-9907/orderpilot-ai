export const DEFAULT_STORE_SETTINGS = {
  storeName: 'UrbanThread Studio',
  instagramHandle: '@urbanthread.in',
  currency: 'INR',
  currencySymbol: '₹',
  supportPhone: '+91 98200 11223',
  deliveryCities: [
    'Mumbai',
    'Delhi',
    'Bengaluru',
    'Pune',
    'Hyderabad',
    'Raipur',
    'Bhilai',
    'Chennai',
    'Kolkata',
    'Ahmedabad',
    'Jaipur',
  ],
  deliveryFeeInr: 79,
  freeDeliveryAboveInr: 1499,
  estimatedDeliveryDays: '3-5 business days',
  discountPolicy: {
    allowBargaining: true,
    maxAutoDiscountPercent: 10,
    minOrderForDiscountInr: 999,
    bulkOrderThresholdQty: 5,
    promoNote: 'Up to 10% instant discount on orders above ₹999. Bulk orders (5+ units) require seller approval.',
    campaigns: [
      {
        id: 'disc-welcome',
        code: 'WELCOME10',
        label: 'First Order 10% Off',
        discountPercent: 10,
        minOrderInr: 999,
        active: true,
        recommended: true,
      },
      {
        id: 'disc-combo',
        code: 'FIT5',
        label: 'Everyday 5% Bundle Offer',
        discountPercent: 5,
        minOrderInr: 1200,
        active: true,
        recommended: true,
      },
      {
        id: 'disc-private8',
        code: 'STYLE8',
        label: 'Private 8% Offer',
        discountPercent: 8,
        minOrderInr: 1499,
        active: true,
        recommended: false,
      },
    ],
  },
  lowStockThreshold: 3,
  aiAutoReply: true,
  autoConfirmOrders: true,
  handoffKeywords: 'refund, complaint, manager, human, damaged, legal',
};

export function createEmptySellerState(displayName = '') {
  const firstName = String(displayName).trim().split(/\s+/)[0]?.slice(0, 40);
  const settings = structuredClone(DEFAULT_STORE_SETTINGS);
  settings.storeName = firstName ? `${firstName}'s Apparel Store` : 'My Apparel Store';
  settings.discountPolicy.campaigns = [];

  return {
    settings,
    products: [],
    orders: [],
    conversations: [],
    whatsappAlerts: [],
    agentLogs: [],
    unmetRequests: [],
  };
}

export const INITIAL_PRODUCTS = [
  {
    id: 'prod-blue-hoodie',
    name: 'Cobalt Blue Oversized Hoodie',
    category: 'Hoodies',
    description:
      '420 GSM French terry cotton oversized hoodie with drop shoulders and kangaroo pocket.',
    marketPriceInr: 1699,
    priceInr: 1299,
    minSellingPriceInr: 1149,
    imageUrl:
      'https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=640&q=80',
    accentHex: '#2563EB',
    deliveryAvailable: true,
    variants: [
      { color: 'Blue', size: 'S', stock: 4 },
      { color: 'Blue', size: 'M', stock: 6 },
      { color: 'Blue', size: 'L', stock: 8 },
      { color: 'Blue', size: 'XL', stock: 5 },
    ],
  },
  {
    id: 'prod-red-hoodie',
    name: 'Crimson Red Oversized Hoodie',
    category: 'Hoodies',
    description:
      'Heavyweight fleece hoodie in deep crimson with ribbed cuffs and relaxed streetwear fit.',
    marketPriceInr: 1699,
    priceInr: 1299,
    minSellingPriceInr: 1149,
    imageUrl:
      'https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?auto=format&fit=crop&w=640&q=80',
    accentHex: '#DC2626',
    deliveryAvailable: true,
    variants: [
      { color: 'Red', size: 'S', stock: 2 },
      { color: 'Red', size: 'M', stock: 3 },
      { color: 'Red', size: 'L', stock: 1 },
      { color: 'Red', size: 'XL', stock: 0 },
    ],
  },
  {
    id: 'prod-black-hoodie',
    name: 'Midnight Black Boxy Hoodie',
    category: 'Hoodies',
    description:
      'Signature jet-black 440 GSM brushed cotton hoodie. Ultra-soft interior for all-day comfort.',
    marketPriceInr: 1799,
    priceInr: 1349,
    minSellingPriceInr: 1199,
    imageUrl:
      'https://images.unsplash.com/photo-1509942774463-acf339cf87d5?auto=format&fit=crop&w=640&q=80',
    accentHex: '#1E293B',
    deliveryAvailable: true,
    variants: [
      { color: 'Black', size: 'S', stock: 5 },
      { color: 'Black', size: 'M', stock: 7 },
      { color: 'Black', size: 'L', stock: 9 },
      { color: 'Black', size: 'XL', stock: 6 },
    ],
  },
  {
    id: 'prod-sage-tee',
    name: 'Sage Green Heavyweight T-Shirt',
    category: 'T-Shirts',
    description:
      '260 GSM combed cotton oversized crew-neck tee in washed sage green. Breathable everyday essential.',
    marketPriceInr: 999,
    priceInr: 799,
    minSellingPriceInr: 699,
    imageUrl:
      'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=640&q=80',
    accentHex: '#4D7C5B',
    deliveryAvailable: true,
    variants: [
      { color: 'Sage', size: 'S', stock: 8 },
      { color: 'Sage', size: 'M', stock: 12 },
      { color: 'Sage', size: 'L', stock: 10 },
      { color: 'Sage', size: 'XL', stock: 7 },
    ],
  },
  {
    id: 'prod-graphic-tee',
    name: 'Off-White Street Graphic T-Shirt',
    category: 'T-Shirts',
    description:
      'Relaxed drop-shoulder tee featuring minimal puff-print back typography on 240 GSM organic cotton.',
    marketPriceInr: 1199,
    priceInr: 899,
    minSellingPriceInr: 799,
    imageUrl:
      'https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?auto=format&fit=crop&w=640&q=80',
    accentHex: '#D6D3D1',
    deliveryAvailable: true,
    variants: [
      { color: 'White', size: 'S', stock: 3 },
      { color: 'White', size: 'M', stock: 9 },
      { color: 'White', size: 'L', stock: 6 },
      { color: 'White', size: 'XL', stock: 4 },
    ],
  },
  {
    id: 'prod-olive-shirt',
    name: 'Olive Relaxed Linen Overshirt',
    category: 'Shirts',
    description:
      'Textured cotton-linen blend overshirt with twin chest pockets. Great layered over a tee.',
    marketPriceInr: 1999,
    priceInr: 1599,
    minSellingPriceInr: 1429,
    imageUrl:
      'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=640&q=80',
    accentHex: '#657147',
    deliveryAvailable: true,
    variants: [
      { color: 'Olive', size: 'M', stock: 4 },
      { color: 'Olive', size: 'L', stock: 5 },
      { color: 'Olive', size: 'XL', stock: 3 },
    ],
  },
  {
    id: 'prod-charcoal-trousers',
    name: 'Charcoal Pleated Cargo Trousers',
    category: 'Trousers',
    description:
      'Wide-leg twill cargo trousers with adjustable waist tabs and clean utility pockets.',
    marketPriceInr: 2199,
    priceInr: 1699,
    minSellingPriceInr: 1499,
    imageUrl:
      'https://images.unsplash.com/photo-1624378439575-d8705ad7ae80?auto=format&fit=crop&w=640&q=80',
    accentHex: '#334155',
    deliveryAvailable: true,
    variants: [
      { color: 'Charcoal', size: 'S', stock: 2 },
      { color: 'Charcoal', size: 'M', stock: 6 },
      { color: 'Charcoal', size: 'L', stock: 4 },
      { color: 'Charcoal', size: 'XL', stock: 2 },
    ],
  },
];

export const INITIAL_ORDERS = [
  {
    id: 'ORD-1041',
    customerName: 'Ananya Verma',
    customerContact: '+91 98765 43210',
    deliveryAddress: 'Plot 14, Sector 6, Bhilai, Chhattisgarh',
    city: 'Bhilai',
    productId: 'prod-black-hoodie',
    productName: 'Midnight Black Boxy Hoodie',
    color: 'Black',
    size: 'M',
    quantity: 1,
    unitPriceInr: 1349,
    discountPercent: 0,
    discountAmountInr: 0,
    finalPriceInr: 1349,
    status: 'Confirmed',
    createdAt: '2026-12-09T09:15:00+05:30',
    sourceConversationId: 'conv-ananya',
  },
  {
    id: 'ORD-1040',
    customerName: 'Kabir Mehta',
    customerContact: '@kabir.fits',
    deliveryAddress: '204 Bandra West, Mumbai, Maharashtra',
    city: 'Mumbai',
    productId: 'prod-sage-tee',
    productName: 'Sage Green Heavyweight T-Shirt',
    color: 'Sage',
    size: 'L',
    quantity: 2,
    unitPriceInr: 799,
    discountPercent: 10,
    discountAmountInr: 160,
    finalPriceInr: 1438,
    status: 'Completed',
    createdAt: '2026-12-08T18:40:00+05:30',
    sourceConversationId: 'conv-kabir',
  },
  {
    id: 'ORD-1039',
    customerName: 'Riya Nair',
    customerContact: '+91 99112 33445',
    deliveryAddress: '12 Indiranagar 100ft Rd, Bengaluru',
    city: 'Bengaluru',
    productId: 'prod-charcoal-trousers',
    productName: 'Charcoal Pleated Cargo Trousers',
    color: 'Charcoal',
    size: 'M',
    quantity: 1,
    unitPriceInr: 1699,
    discountPercent: 0,
    discountAmountInr: 0,
    finalPriceInr: 1699,
    status: 'Processing',
    createdAt: '2026-12-08T15:10:00+05:30',
    sourceConversationId: 'conv-riya',
  },
];

export const INITIAL_CONVERSATIONS = [
  {
    id: 'conv-rohan',
    customerName: 'Rohan Sharma',
    customerHandle: '@rohan.streetwear',
    avatarInitials: 'RS',
    unreadCount: 1,
    handlerMode: 'AI', // 'AI' | 'HUMAN'
    status: 'Active',
    lastMessageAt: '2026-12-09T10:25:00+05:30',
    pendingDraftOrder: null,
    messages: [
      {
        id: 'msg-1',
        sender: 'customer',
        text: 'Hey! Love your drops. Do you have hoodies or oversized tees available right now?',
        timestamp: '10:22 AM',
      },
      {
        id: 'msg-2',
        sender: 'ai',
        text: 'Hey Rohan! Welcome to UrbanThread Studio. Yes, our Cobalt Blue & Midnight Black Oversized Hoodies and Heavyweight T-Shirts are ready to ship across India. Which style, color, and size are you looking for?',
        timestamp: '10:23 AM',
        products: [
          {
            id: 'prod-blue-hoodie',
            name: 'Cobalt Blue Oversized Hoodie',
            marketPriceInr: 1699,
    priceInr: 1299,
    minSellingPriceInr: 1149,
            imageUrl:
              'https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=640&q=80',
            badge: 'In Stock (S–XL)',
          },
          {
            id: 'prod-sage-tee',
            name: 'Sage Green Heavyweight T-Shirt',
            marketPriceInr: 999,
    priceInr: 799,
    minSellingPriceInr: 699,
            imageUrl:
              'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=640&q=80',
            badge: 'Best Seller',
          },
        ],
      },
    ],
  },
  {
    id: 'conv-ananya',
    customerName: 'Ananya Verma',
    customerHandle: '@ananya.v',
    avatarInitials: 'AV',
    unreadCount: 0,
    handlerMode: 'AI',
    status: 'Order Placed',
    lastMessageAt: '2026-12-09T09:15:00+05:30',
    pendingDraftOrder: null,
    messages: [
      {
        id: 'msg-a1',
        sender: 'customer',
        text: 'Hi, is the black boxy hoodie available in M? Deliver to Bhilai?',
        timestamp: '09:12 AM',
      },
      {
        id: 'msg-a2',
        sender: 'ai',
        text: 'Yes! Midnight Black Boxy Hoodie (Size M) is in stock at ₹1,349, and we deliver to Bhilai in 3-5 business days. Please share your name, phone, and full address to prepare your order summary.',
        timestamp: '09:13 AM',
      },
      {
        id: 'msg-a3',
        sender: 'customer',
        text: 'Ananya Verma, +91 98765 43210, Plot 14, Sector 6, Bhilai. Yes confirm my order.',
        timestamp: '09:14 AM',
      },
      {
        id: 'msg-a4',
        sender: 'ai',
        text: 'Order #ORD-1041 is confirmed for 1x Midnight Black Boxy Hoodie (M) at ₹1,349. Our team has been notified!',
        timestamp: '09:15 AM',
      },
    ],
  },
  {
    id: 'conv-dev',
    customerName: 'Dev Patel',
    customerHandle: '@dev_p09',
    avatarInitials: 'DP',
    unreadCount: 1,
    handlerMode: 'HUMAN',
    status: 'Escalated',
    lastMessageAt: '2026-12-09T09:50:00+05:30',
    pendingDraftOrder: null,
    messages: [
      {
        id: 'msg-d1',
        sender: 'customer',
        text: 'Need 18 oversized t-shirts for our college fest with custom print and 35% off.',
        timestamp: '09:49 AM',
      },
      {
        id: 'msg-d2',
        sender: 'ai',
        text: 'That sounds awesome! Since this is a bulk order (18 units) with custom printing and a special discount request, I have escalated your chat to our store owner so they can give you a custom quote directly.',
        timestamp: '09:50 AM',
      },
    ],
  },
];

export const INITIAL_WHATSAPP_ALERTS = [
  {
    id: 'wa-101',
    type: 'order_confirmed',
    title: 'New Order Confirmed #ORD-1041',
    message:
      '✅ *Order Confirmed — #ORD-1041*\nCustomer: Ananya Verma (+91 98765 43210)\nItem: 1x Midnight Black Boxy Hoodie (Black / M)\nTotal: ₹1,349\nDelivery: Plot 14, Sector 6, Bhilai, Chhattisgarh\nInventory updated automatically.',
    timestamp: '09:15 AM',
    read: false,
    relatedOrderId: 'ORD-1041',
  },
  {
    id: 'wa-102',
    type: 'escalation',
    title: 'Human Handoff Needed — Bulk Order',
    message:
      '⚠️ *Human Intervention Requested*\nCustomer: Dev Patel (@dev_p09)\nReason: Bulk request for 18 custom t-shirts + 35% discount (exceeds auto-policy limit of 5 units / 10% max).\nAI paused autonomous execution.',
    timestamp: '09:50 AM',
    read: false,
    relatedConversationId: 'conv-dev',
  },
  {
    id: 'wa-103',
    type: 'low_stock',
    title: 'Low Stock Warning — Crimson Red Hoodie',
    message:
      '📦 *Low Stock Alert*\nCrimson Red Oversized Hoodie is OUT OF STOCK in XL (0 left) and low in L (1 left) and S (2 left). Consider restocking soon.',
    timestamp: '08:45 AM',
    read: true,
    relatedProductId: 'prod-red-hoodie',
  },
];

export const INITIAL_AGENT_LOGS = [
  {
    id: 'log-1',
    timestamp: '09:50:12',
    conversationId: 'conv-dev',
    customerName: 'Dev Patel',
    toolName: 'escalate_to_human',
    status: 'escalated',
    argsSummary: 'reason="bulk_order_18_units_custom_35pct"',
    resultSummary: 'Paused AI auto-reply & notified seller on WhatsApp Alert panel.',
  },
  {
    id: 'log-2',
    timestamp: '09:15:04',
    conversationId: 'conv-ananya',
    customerName: 'Ananya Verma',
    toolName: 'notify_seller',
    status: 'completed',
    argsSummary: 'orderId="ORD-1041", channel="in_app_whatsapp"',
    resultSummary: 'Sent order confirmation alert #ORD-1041 to seller.',
  },
  {
    id: 'log-3',
    timestamp: '09:15:02',
    conversationId: 'conv-ananya',
    customerName: 'Ananya Verma',
    toolName: 'create_order',
    status: 'completed',
    argsSummary: 'product="prod-black-hoodie", size="M", qty=1, confirmed=true',
    resultSummary: 'Created #ORD-1041 (₹1,349) and deducted 1 unit from Black/M stock.',
  },
  {
    id: 'log-4',
    timestamp: '09:13:01',
    conversationId: 'conv-ananya',
    customerName: 'Ananya Verma',
    toolName: 'check_inventory',
    status: 'completed',
    argsSummary: 'product="prod-black-hoodie", color="Black", size="M"',
    resultSummary: 'Verified 8 units available at ₹1,349; Bhilai delivery confirmed.',
  },
];
