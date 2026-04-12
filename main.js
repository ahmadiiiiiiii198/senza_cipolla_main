import './style.css';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://uxtxggbdikinzmjmahfe.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InV4dHhnZ2JkaWtpbnptam1haGZlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQxNzI3NzUsImV4cCI6MjA4OTc0ODc3NX0.foH_5S9cgzhrBMOFQN1oGHUbm0CJWUHcGEyJyyltMRs';
const supabase = createClient(supabaseUrl, supabaseKey);

// --- Data ---
let menuItems = [];
let cart = [];

let orderSettings = {
  type: 'delivery', // 'delivery' or 'collection'
  timeType: 'asap', // 'asap' or 'specific'
  timeValue: '',
  details: {
    name: '',
    phone: '',
    address: '',
    notes: ''
  }
};

// --- DOM Elements ---
const menuContainer = document.getElementById('menu-container');
const categoryContainer = document.querySelector('.menu-categories');
const cartBtn = document.getElementById('cart-btn');
const cartCount = document.getElementById('cart-count');
const modalOverlay = document.getElementById('order-modal');
const closeModalBtn = document.querySelector('.close-modal');
const modalBody = document.getElementById('modal-body');
const modalFooter = document.getElementById('modal-footer');
const hamburger = document.querySelector('.hamburger');
const mobileMenu = document.querySelector('.mobile-menu');

// --- Initialization ---
async function init() {
  setupEventListeners();
  observeAnimations();

  // Show loading state
  menuContainer.innerHTML = '<p class="text-center" style="grid-column: 1/-1; padding: 2rem;">Loading menu from database...</p>';

  // Fetch Menu
  const { data, error } = await supabase
    .from('menu_items')
    .select('*')
    .eq('is_active', true)
    .order('display_order', { ascending: true });

  if (error) {
    console.error("Error fetching menu:", error);
    menuContainer.innerHTML = '<p class="text-center" style="color:red; grid-column: 1/-1;">Failed to load menu. Please refresh.</p>';
    return;
  }

  if (data && data.length > 0) {
    menuItems = data.map(item => {
      // Parse '€5,00' to 5.00
      let p = 0;
      if (item.price) {
        let str = String(item.price).replace('€', '').trim();
        str = str.replace(',', '.');
        p = parseFloat(str) || 0;
      }
      return {
        ...item,
        numPrice: p
      };
    });
  }

  renderCategoryButtons();
  renderMenu('all');
  updateCartUI();
}

function renderCategoryButtons() {
  if (!categoryContainer) return;
  
  // Get unique categories
  const cats = [...new Set(menuItems.map(i => i.category).filter(Boolean))];
  
  let html = `<button class="btn secondary category-btn active" data-category="all">All</button>`;
  
  cats.forEach(cat => {
    html += `<button class="btn secondary category-btn" data-category="${cat}">${cat}</button>`;
  });
  
  categoryContainer.innerHTML = html;

  // re-attach events
  const categoryBtns = document.querySelectorAll('.category-btn');
  categoryBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
      document.querySelectorAll('.category-btn').forEach(b => b.classList.remove('active'));
      e.target.classList.add('active');
      const cat = e.target.dataset.category;
      renderMenu(cat);
    });
  });
}

function observeAnimations() {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
      }
    });
  }, { threshold: 0.1 });

  document.querySelectorAll('.animate-on-scroll').forEach(el => observer.observe(el));
}

function setupEventListeners() {
  // Mobile Menu
  if (hamburger && mobileMenu) {
    hamburger.addEventListener('click', () => {
      hamburger.classList.toggle('active');
      mobileMenu.classList.toggle('active');
    });

    mobileMenu.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => {
        hamburger.classList.remove('active');
        mobileMenu.classList.remove('active');
      });
    });
  }

  // Cart Interactions
  if(cartBtn) cartBtn.addEventListener('click', openCartModal);
  if(closeModalBtn) closeModalBtn.addEventListener('click', closeCartModal);
  if(modalOverlay) {
    modalOverlay.addEventListener('click', (e) => {
      if (e.target === modalOverlay) closeCartModal();
    });
  }
}

// --- Menu Rendering ---
function renderMenu(category) {
  menuContainer.innerHTML = '';

  const filtered = category === 'all'
    ? menuItems
    : menuItems.filter(item => item.category === category);

  if (filtered.length === 0) {
    menuContainer.innerHTML = '<p class="text-center" style="grid-column: 1/-1; font-size: 1.2rem; margin-top: 2rem;">No items found in this category.</p>';
    return;
  }

  filtered.forEach((item, index) => {
    const card = document.createElement('div');
    card.className = 'menu-card animate-on-scroll';
    card.style.animationDelay = `${(index % 4) * 0.1}s`;
    
    // Fallback images if image_url is empty in db
    let defaultImg = "https://images.unsplash.com/photo-1544025162-d76694265947?w=800&q=80"; // fallback kebab
    if (item.category && item.category.toLowerCase().includes('pizz')) {
      defaultImg = "https://images.unsplash.com/photo-1574071318508-1cdbab80d002?w=800&q=80"; // fallback pizza
    }
    
    const imageSrc = item.image_url ? item.image_url : defaultImg;
    
    card.innerHTML = `
      <div class="card-img">
        <img src="${imageSrc}" alt="${item.name}" loading="lazy">
      </div>
      <div class="card-content">
        <h3>${item.name}</h3>
        <p>${item.description || ''}</p>
        <div class="card-bottom">
          <span class="price">€${item.numPrice.toFixed(2)}</span>
          <button class="btn-add" onclick="window.addToCart('${item.id}', event)">+</button>
        </div>
      </div>
    `;
    menuContainer.appendChild(card);
    
    // Trigger paint
    setTimeout(() => card.classList.add('visible'), 50);
  });
}

// --- Cart Logic ---
window.addToCart = (id, event) => {
  const item = menuItems.find(i => i.id === id);
  if(!item) return;

  const existing = cart.find(i => i.id === id);

  if (existing) {
    existing.qty++;
  } else {
    cart.push({ ...item, qty: 1 });
  }

  updateCartBadge();
  
  if (event) {
    const btn = event.target;
    const ogText = btn.innerText;
    btn.innerHTML = '✓';
    btn.style.backgroundColor = 'var(--primary)';
    btn.style.color = '#000';
    setTimeout(() => {
      btn.innerText = ogText;
      btn.style.backgroundColor = '';
      btn.style.color = '';
    }, 1000);
  }
};

window.removeFromCart = (id) => {
  const idx = cart.findIndex(i => i.id === id);
  if (idx > -1) {
    if (cart[idx].qty > 1) {
      cart[idx].qty--;
    } else {
      cart.splice(idx, 1);
    }
  }
  updateCartBadge();
  renderCartView();
};

function updateCartBadge() {
  const totalQty = cart.reduce((acc, item) => acc + item.qty, 0);
  if(cartCount) cartCount.innerText = totalQty;

  if (totalQty > 0 && cartBtn) {
    cartBtn.style.transform = 'scale(1.2)';
    setTimeout(() => cartBtn.style.transform = 'scale(1)', 300);
  }
}

// --- Modal Logic ---
function openCartModal() {
  modalOverlay.classList.add('active');
  renderCartView();
}

function closeCartModal() {
  modalOverlay.classList.remove('active');
}

window.renderCartView = function() {
  document.getElementById('modal-title').innerText = 'Your Premium Cart';

  if (cart.length === 0) {
    modalBody.innerHTML = `
      <div class="text-center" style="padding: 3rem 1rem;">
        <span style="font-size: 4rem; display: block; margin-bottom: 1rem; color: var(--primary);">🛒</span>
        <p style="font-size: 1.2rem; color: var(--text-muted);">Your culinary journey hasn't started yet.</p>
        <button class="btn primary mt-2" onclick="closeCartModal()">Discover Menu</button>
      </div>
    `;
    modalFooter.innerHTML = '';
    return;
  }

  // Render Items
  let html = '<div class="cart-items">';
  let total = 0;

  cart.forEach(item => {
    const itemTotal = item.numPrice * item.qty;
    total += itemTotal;
    html += `
      <div class="cart-item">
        <div class="item-info">
          <h4>${item.name}</h4>
          <span class="price">€${item.numPrice.toFixed(2)}</span>
        </div>
        <div class="item-controls">
          <button class="qty-btn" onclick="window.removeFromCart('${item.id}')">-</button>
          <span class="item-qty">${item.qty}</span>
          <button class="qty-btn" onclick="window.addToCart('${item.id}'); window.renderCartView()">+</button>
        </div>
      </div>
    `;
  });
  html += '</div>';

  html += `
    <div class="cart-total" style="border-top: 1px solid rgba(255,255,255,0.1); margin-top: 1.5rem; padding-top: 1.5rem; display: flex; justify-content: space-between; font-size: 1.4rem; font-weight: 700;">
      <span>Total</span>
      <span style="color: var(--primary);">€${total.toFixed(2)}</span>
    </div>
  `;

  modalBody.innerHTML = html;

  modalFooter.innerHTML = `
    <button class="btn primary btn-block" style="width: 100%;" onclick="window.renderOrderSettings()">Proceed to Secure Checkout</button>
  `;
}

window.renderOrderSettings = function() {
  document.getElementById('modal-title').innerText = 'Checkout Details';

  const isDelivery = orderSettings.type === 'delivery';

  let html = `
    <div class="order-type-switch" data-active="${orderSettings.type}">
      <div class="switch-slider"></div>
      <div class="switch-option ${isDelivery ? 'active' : ''}" onclick="window.setOrderType('delivery')">Delivery</div>
      <div class="switch-option ${!isDelivery ? 'active' : ''}" onclick="window.setOrderType('collection')">Pickup</div>
    </div>

    <form id="order-form" onsubmit="event.preventDefault();">
      <div class="form-group">
        <label>Full Name *</label>
        <input type="text" class="form-input" id="input-name" value="${orderSettings.details.name}" placeholder="Enter your name" required>
      </div>
      <div class="form-group">
        <label>Phone Number *</label>
        <input type="tel" class="form-input" id="input-phone" value="${orderSettings.details.phone}" placeholder="+39 347..." required>
      </div>
  `;

  if (isDelivery) {
    html += `
      <div class="form-group animate-up" style="animation-duration: 0.4s;">
        <label>Delivery Address *</label>
        <input type="text" class="form-input" id="input-address" value="${orderSettings.details.address}" placeholder="Via Roma 1, Turin" required>
      </div>
    `;
  }

  html += `
      <div class="form-group mt-2">
        <label>Preparation Time</label>
        <div class="time-toggle">
          <button type="button" class="time-btn ${orderSettings.timeType === 'asap' ? 'active' : ''}" onclick="window.setTimeType('asap')">ASAP (30-45min)</button>
          <button type="button" class="time-btn ${orderSettings.timeType === 'specific' ? 'active' : ''}" onclick="window.setTimeType('specific')">Specific Time</button>
        </div>
      </div>
  `;

  if (orderSettings.timeType === 'specific') {
    html += `
      <div class="form-group animate-up" style="animation-duration: 0.4s;">
        <label>Select Time</label>
        <input type="time" class="form-input" id="input-time" min="11:00" max="03:00" value="${orderSettings.timeValue || '12:00'}">
        <p style="font-size: 0.85rem; color: var(--text-muted); margin-top: 0.4rem;">Operating hours: 11:00 AM - 03:00 AM</p>
      </div>
    `;
  }

  html += `
      <div class="form-group mt-2">
        <label>Special Requests</label>
        <textarea class="form-input" id="input-notes" rows="2" placeholder="Allergies, door code, etc.">${orderSettings.details.notes}</textarea>
      </div>
    </form>
  `;

  modalBody.innerHTML = html;

  modalFooter.innerHTML = `
    <div style="display: flex; gap: 1rem;">
      <button class="btn secondary" style="flex: 1;" onclick="window.renderCartView()">Back</button>
      <button class="btn primary" style="flex: 2;" onclick="window.placeOrder()" id="place-order-btn">Submit Order</button>
    </div>
  `;
}

window.setOrderType = (type) => {
  orderSettings.type = type;
  saveFormValues();
  window.renderOrderSettings();
};

window.setTimeType = (type) => {
  orderSettings.timeType = type;
  saveFormValues();
  window.renderOrderSettings();
};

function saveFormValues() {
  const nameEl = document.getElementById('input-name');
  if (nameEl) orderSettings.details.name = nameEl.value;

  const phoneEl = document.getElementById('input-phone');
  if (phoneEl) orderSettings.details.phone = phoneEl.value;

  const addrEl = document.getElementById('input-address');
  if (addrEl) orderSettings.details.address = addrEl.value;

  const notesEl = document.getElementById('input-notes');
  if (notesEl) orderSettings.details.notes = notesEl.value;

  const timeEl = document.getElementById('input-time');
  if (timeEl) orderSettings.timeValue = timeEl.value;
}

window.placeOrder = async () => {
  saveFormValues();

  if (!orderSettings.details.name || !orderSettings.details.phone) {
    alert('Please provide your name and phone number to proceed.');
    return;
  }
  if (orderSettings.type === 'delivery' && !orderSettings.details.address) {
    alert('Please enter a delivery address.');
    return;
  }

  const btn = document.getElementById('place-order-btn');
  btn.disabled = true;
  btn.innerText = "Processing...";

  const total = cart.reduce((acc, i) => acc + i.numPrice * i.qty, 0);
  const timeStr = orderSettings.timeType === 'asap' ? 'ASAP' : `At ${orderSettings.timeValue}`;

  // Format items to match Android app expected schema: {name, price, quantity}
  const formattedItems = cart.map(item => ({
    name: item.name,
    price: item.numPrice,
    quantity: item.qty
  }));

  // Insert to supabase - matches exact schema the Android admin app expects
  try {
    const { error } = await supabase.from('orders').insert([{
      customer_name: orderSettings.details.name,
      customer_phone: orderSettings.details.phone,
      order_type: orderSettings.type === 'collection' ? 'pickup' : orderSettings.type,
      pickup_time: orderSettings.type === 'collection' || orderSettings.type === 'pickup'
        ? timeStr : null,
      items: formattedItems,
      total: total.toFixed(2),
      total_amount: total.toFixed(2),
      notes: orderSettings.details.notes || null,
      status: 'pending',
      delivery_address: orderSettings.type === 'delivery' ? orderSettings.details.address : null
    }]);

    if (error) {
      console.error("Supabase insert error", error);
      alert("Failed to create order in database. Please try again or call us.");
      btn.disabled = false;
      btn.innerText = "Submit Order";
      return;
    }
  } catch(e) {
    console.error("Error", e);
  }

  // Construct WhatsApp Message
  let msg = `🌟 *New Premium Order - Pizzeria Senza Cipolla* 🌟\n`;
  msg += `---------------------------\n`;

  cart.forEach(item => {
    msg += `▪ ${item.qty}x ${item.name} (€${(item.numPrice * item.qty).toFixed(2)})\n`;
  });

  msg += `---------------------------\n`;
  msg += `💰 *Total: €${total.toFixed(2)}*\n\n`;

  msg += `👤 *Customer Details*\n`;
  msg += `Name: ${orderSettings.details.name}\n`;
  msg += `Phone: ${orderSettings.details.phone}\n`;
  msg += `Mode: *${orderSettings.type.toUpperCase()}*\n`;

  if (orderSettings.type === 'delivery') {
    msg += `📍 Address: ${orderSettings.details.address}\n`;
  }

  msg += `⏰ Time: ${timeStr}\n`;

  if (orderSettings.details.notes) {
    msg += `📝 Notes: ${orderSettings.details.notes}\n`;
  }

  const phone = "393479190907";
  const url = `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;

  window.open(url, '_blank');
  
  // Clear Cart
  cart = [];
  updateCartBadge();
  closeCartModal();
};

// Start
init();
