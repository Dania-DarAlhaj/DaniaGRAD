import React, { useState, useEffect, useRef } from 'react';
import 'bootstrap/dist/css/bootstrap.min.css';
import { motion, AnimatePresence } from 'framer-motion';
import '../style/VenuesPage.css';
import { supabase } from '../supabaseClient';
import { useNavigate, Link } from "react-router-dom";

export default function VenuesPage() {

  /* ================= STATES ================= */
  const [venues, setVenues] = useState([]);
  const [loading, setLoading] = useState(true);

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedLocation, setSelectedLocation] = useState('all');
  const [selectedPrice, setSelectedPrice] = useState('all');
  const [selectedCapacity, setSelectedCapacity] = useState('all');

  const [chatOpen, setChatOpen] = useState(false);
  const [messages, setMessages] = useState([
    { type: 'bot', 
      text: 'Welcome! I\'m here to help you find the perfect venue for your wedding celebration. How can I assist you today?' }
  ]);
  const [inputMessage, setInputMessage] = useState('');
  const messagesEndRef = useRef(null);
useEffect(() => {
  const fetchVenues = async () => {
    setLoading(true);

    // استعلام بدون فلترة أولية
    const { data, error } = await supabase
      .from("hall")
      .select(`
        *,
        owners:owner_id (
          rate,
          rating_count,
          description,
          users:user_id ( city )
        )
      `);

    if (error) {
      console.error(error);
    } else {
      setVenues(data || []);
    }

    setLoading(false);
  };

  fetchVenues();
}, []);



 /* ================= CHATBOT + GEMINI ================= */
const callGemini = async (userMessage) => {
  try {
    const prompt = `
You are an assistant that extracts filters from user text.
Return ONLY a valid JSON object with fields:
city, men_capacity, max_price, parking

User message:
"${userMessage}"
`;

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent?key=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVueXFvd3F6bnB5aW96YmNycnp1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQ2MTI2MjMsImV4cCI6MjA4MDE4ODYyM30.N5vY7Kx79SOfXc28LmHCSQK7rKpZ99J2sLvJoLCMrRg`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
        }),
      }
    );

    const data = await res.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;

    return JSON.parse(text || "{}"); // fallback empty object
  } catch (err) {
    console.error("Gemini error:", err);
    return {};
  }
};
const fetchFilteredVenues = async (filters) => {
  try {
    const { data, error } = await supabase
      .from("hall")
      .select(`
        *,
        owners:owner_id (
          rate,
          rating_count,
          description,
          users:user_id ( city )
        )
      `);

    if (error) console.error(error);

    let filtered = data || [];

    if (filters.city) {
      filtered = filtered.filter(v => v.owners?.users?.city === filters.city);
    }
    if (filters.min_capacity) {
      filtered = filtered.filter(v => (v.men_capacity + v.women_capacity) >= filters.min_capacity);
    }
    if (filters.parking) {
      filtered = filtered.filter(v => v.parking === true);
    }

    return filtered;
  } catch (err) {
    console.error(err);
    return [];
  }
};

// ================== HANDLE SEND MESSAGE ==================
const handleSendMessage = async () => {
  if (!inputMessage.trim()) return;

  // المستخدم كتب
  setMessages(prev => [...prev, { type: 'user', text: inputMessage }]);
  setInputMessage('');

  // Gemini يحلل الرسالة ويطلع الفلاتر
  const filters = await callGemini(inputMessage);

  // Supabase يجيب القاعات حسب الفلاتر
  const venuesData = await fetchFilteredVenues(filters); // عدّل fetchFilteredVenues ليعيد data بدل setVenues مباشرة

  if (venuesData.length === 0) {
    setMessages(prev => [
      ...prev,
      { type: 'bot', text: 'آسف، ما في قاعات مناسبة لطلبك 😔' }
    ]);
  } else {
    // نقدر نجيب أول 1-3 قاعات ونعرضهم
    const names = venuesData.slice(0, 3).map(v => v.hall_type).join(', ');
    setMessages(prev => [
      ...prev,
      { type: 'bot', text: `لقيتلك أفضل القاعات حسب طلبك 👇\n${names}` }
    ]);
  }

  // نحدّث الواجهة كمان
  setVenues(venuesData);
};



 const navigate = useNavigate();
  /* ================= FILTERS ================= */
  const locations = ['all', 'Ramallah', 'Nablus', 'Bethlehem', 'Hebron'];

  const priceRanges = [
    { value: 'all', label: 'All Prices' },
    { value: 'low', label: 'Under 7,000 ₪' },
    { value: 'medium', label: '7,000 - 9,000 ₪' },
    { value: 'high', label: 'Over 9,000 ₪' }
  ];

  const capacityRanges = [
    { value: 'all', label: 'All Capacities' },
    { value: 'small', label: 'Under 250 guests' },
    { value: 'medium', label: '250 - 350 guests' },
    { value: 'large', label: 'Over 350 guests' }
  ];

  const filteredVenues = venues.filter(v => {
    const matchSearch =
      v.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      v.location?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      v.hall_type?.toLowerCase().includes(searchTerm.toLowerCase());

    const matchLocation = selectedLocation === 'all' || v.location === selectedLocation;

    const matchPrice =
      selectedPrice === 'all' ||
      (selectedPrice === 'low' && v.price < 7000) ||
      (selectedPrice === 'medium' && v.price >= 7000 && v.price <= 9000) ||
      (selectedPrice === 'high' && v.price > 9000);

    const matchCapacity =
      selectedCapacity === 'all' ||
      (selectedCapacity === 'small' && v.capacity < 250) ||
      (selectedCapacity === 'medium' && v.capacity >= 250 && v.capacity <= 350) ||
      (selectedCapacity === 'large' && v.capacity > 350);

    return matchSearch && matchLocation && matchPrice && matchCapacity;
  });

  /* ================= CHATBOT ================= */
  const handleSendMessagee = () => {
    if (!inputMessage.trim()) return;

    setMessages(prev => [...prev, { type: 'user', text: inputMessage }]);
    setInputMessage('');

    setTimeout(() => {
      setMessages(prev => [...prev, { type: 'bot', text: generateBotResponse(inputMessage) }]);
    }, 800);
  };

  const generateBotResponse = (msg) => {
    msg = msg.toLowerCase();
    if (msg.includes('price')) return 'Prices range from 6,500 ₪ to 10,500 ₪.';
    if (msg.includes('location')) return 'We have venues in Ramallah, Nablus, Bethlehem and Hebron.';
    if (msg.includes('capacity')) return 'Our venues host between 200 and 400 guests.';
    if (msg.includes('book')) return 'To book a visit, please leave your number or contact us.';
    if (msg.includes('parking')) return 'Many of our venues offer parking facilities. Check individual venue details.';
    if (msg.includes('type')) return 'We have various hall types available. Use the search to find specific types.';
    return 'I can help you with prices, locations, capacities, parking, hall types and booking.';
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  /* ================= FONT & NAVBAR SCROLL ================= */
  useEffect(() => {
    const link = document.createElement('link');
    link.href = 'https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;600;700&family=Lato:wght@300;400;600&display=swap';
    link.rel = 'stylesheet';
    if (!document.head.querySelector('link[href*="Playfair"]')) {
      document.head.appendChild(link);
    }

    const handleScroll = () => {
      const navbar = document.querySelector('.wps-navbar');
      if (navbar) {
        window.scrollY > 50
          ? navbar.classList.add('navbar-scrolled')
          : navbar.classList.remove('navbar-scrolled');
      }
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  /* ================= UI ================= */
  return (
    <div>

      {/* ================= NAVBAR ================= */}
      <nav className="navbar navbar-expand-lg navbar-light wps-navbar">
        <div className="container">
          <Link className="navbar-brand d-flex align-items-center" to="/">
            <motion.div
              initial={{ scale: 0, rotate: -180 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ duration: 0.8 }}
              className="logo-box"
            >
              WPS
            </motion.div>
            <span className="brand-primary">Wedding Planning System</span>
          </Link>

          <button className="navbar-toggler" data-bs-toggle="collapse" data-bs-target="#navMenu">
            <span className="navbar-toggler-icon"></span>
          </button>

          <div className="collapse navbar-collapse" id="navMenu">
            <ul className="navbar-nav ms-auto">
              <li className="nav-item"><Link className="nav-link" to="/">Home</Link></li>
              <li className="nav-item"><Link className="nav-link active" to="/VenuesPage">Venues</Link></li>
              <li className="nav-item"><Link className="nav-link" to="/DecorPage">Decoration</Link></li>
              <li className="nav-item"><Link className="nav-link" to="/DJ">DJ</Link></li>
              <li className="nav-item"><Link className="nav-link" to="/CakePage">Cakes</Link></li>
              <li className="nav-item"><Link className="nav-link" to="/PhotographersPage">Photography</Link></li>
              <li className="nav-item ms-3"><Link className="btn btn-primary-custom" to="/login">Log in</Link></li>
            </ul>
          </div>
        </div>
      </nav>

      {/* ================= CONTENT ================= */}
      <div className="venues-page">
        <div className="container">

          <h1 className="page-title">Luxury Wedding Venues</h1>
          <p className="page-subtitle">Discover the most exquisite venues for your dream wedding</p>

          {/* SEARCH */}
          <input
            type="text"
            className="search-input"
            placeholder="Search venues by name, location, or type..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />

          {/* FILTERS */}
          <div className="row mt-4">
            <div className="col-md-4">
              <select className="filter-select" value={selectedLocation} onChange={e => setSelectedLocation(e.target.value)}>
                <option value="all">All Locations</option>
                {locations.slice(1).map(l => <option key={l} value={l}>{l}</option>)}
              </select>
            </div>

            <div className="col-md-4">
              <select className="filter-select" value={selectedPrice} onChange={e => setSelectedPrice(e.target.value)}>
                {priceRanges.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
              </select>
            </div>

            <div className="col-md-4">
              <select className="filter-select" value={selectedCapacity} onChange={e => setSelectedCapacity(e.target.value)}>
                {capacityRanges.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
            </div>
          </div>
{/* VENUES */}
{loading ? (
  <p className="text-center my-5">Loading venues...</p>
) : filteredVenues.length === 0 ? (
  <p className="text-center my-5">No venues found matching your criteria.</p>
) : (
  <div className="venues-grid">
    {filteredVenues.map((v, i) => (
      <motion.div
        key={v.hall_id}
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: i * 0.1 }}
      >
        <div className="venue-card">
          <img
            src={v.imgurl || 'https://via.placeholder.com/400x300?text=No+Image'}
            alt={v.hall_type}
            className="venue-image"
          />
<div className="venue-rating">
  ⭐ {v.owners?.rate ?? 0}/5
  <span className="rating-count">
    ({v.owners?.rating_count ?? 0})
  </span>
</div>

          <h3>{v.hall_type}</h3>

          <p>{v.owners?.description}</p>

          <div className="venue-details">
            <p>📍 {v.owners?.users?.city}</p>
            <p>👥 {v.men_capacity + v.women_capacity} guests</p>
            {v.hall_type && <p>🏛️ {v.hall_type}</p>}
            {v.parking && <p>🅿️ Parking Available</p>}
            {v.rate && <p>⭐ {v.rate}/5</p>}
          </div>

          <div className="venue-price">
            {v.price?.toLocaleString()} ₪
          </div>

    <button
  className="btn-book"
  onClick={() => navigate(`/venue/${v.owner_id}`)}
>
  see more
</button>

        </div>
      </motion.div>
    ))}
  </div>
)}

        </div>
      </div>

      {/* ================= FOOTER ================= */}
        <footer>
        <div className="container">
          <div className="row">
            <div className="col-lg-4 mb-4">
              <div className="brand-primary" style={{fontSize: '1.6rem', marginBottom: '1rem'}}>Wedding Planning System</div>
              <p style={{color: '#c9c5c0', fontFamily: 'Lato, sans-serif'}}>Your trusted partner in orchestrating extraordinary Palestinian wedding celebrations with unparalleled elegance and sophistication.</p>
            </div>
            <div className="col-lg-2 col-md-4 mb-4">
              <h5 className="footer-heading">Company</h5>
              <ul className="footer-links">
                <li><a href="#">About Us</a></li>
                <li><a href="#">Careers</a></li>
                <li><a href="#">Press</a></li>
                <li><a href="#">Blog</a></li>
              </ul>
            </div>
            <div className="col-lg-2 col-md-4 mb-4">
              <h5 className="footer-heading">Support</h5>
              <ul className="footer-links">
                <li><a href="#">Help Center</a></li>
                <li><a href="#">Contact Us</a></li>
                <li><a href="#">Privacy Policy</a></li>
                <li><a href="#">Terms of Service</a></li>
              </ul>
            </div>
            <div className="col-lg-2 col-md-4 mb-4">
              <h5 className="footer-heading">Vendors</h5>
              <ul className="footer-links">
                <li><a href="#">List Your Venue</a></li>
                <li><a href="#">Join as Vendor</a></li>
                <li><a href="#">Vendor Resources</a></li>
              </ul>
            </div>
            <div className="col-lg-2 mb-4">
              <h5 className="footer-heading">Connect</h5>
              <ul className="footer-links">
                <li><a href="#">Facebook</a></li>
                <li><a href="#">Instagram</a></li>
                <li><a href="#">Twitter</a></li>
                <li><a href="#">LinkedIn</a></li>
              </ul>
            </div>
          </div>
          <div className="footer-bottom">
            <p>© {new Date().getFullYear()} Wedding Planning System. All rights reserved. Crafted with excellence.</p>
          </div>
        </div>
      </footer>

      {/* ================= CHATBOT ================= */}
   
        <div className="chatbot-container">
  <AnimatePresence>
    {chatOpen && (
      <motion.div
        className="chatbot-window"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
      >
        <div className="chatbot-messages">
          {messages.map((m, i) => (
            <div key={i} className={`message message-${m.type}`}>
              {m.text}
            </div>
          ))}
          <div ref={messagesEndRef} />
        </div>
        <input
          className="chatbot-input"
          value={inputMessage}
          onChange={(e) => setInputMessage(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
          placeholder="اكتب رسالتك..."
        />
      </motion.div>
    )}
  </AnimatePresence>

  <button
    className="chatbot-toggle"
    onClick={() => setChatOpen(!chatOpen)}
  >
    {chatOpen ? '✕' : '💬'}
  </button>
</div>

    
    </div>
  );
}