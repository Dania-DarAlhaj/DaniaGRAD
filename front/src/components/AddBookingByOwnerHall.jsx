import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { supabase } from "../supabaseClient";
import '../style/VenueOwnerPage.css';
import '../style/AddBookingByOwnerHall.css';

export default function AddBookingByOwnerHall() {
  const location = useLocation();
  const navigate = useNavigate();
const [searchTerm, setSearchTerm] = useState("");
const [searchName, setSearchName] = useState("");
const [searchPhone, setSearchPhone] = useState("");
const [searchDate, setSearchDate] = useState("");

  const userId = location.state?.userId;
  const [bookings, setBookings] = useState([]);
  const [halls, setHalls] = useState([]);
  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    city: "",
    description: "",
    finalPrice: "",
    booking_date: ""
  });

  // fetch halls automatically based on user_id
  useEffect(() => {
    if (!userId) {
      navigate("/login");
      return;
    }

    const fetchHalls = async () => {
      const { data: ownerData, error: ownerError } = await supabase
        .from("owners")
        .select("owner_id")
        .eq("user_id", userId)
        .single();

      if (ownerError) {
        console.error("Error fetching owner:", ownerError);
        return;
      }

      const owner_id = ownerData.owner_id;

      const { data: ownerHalls, error: hallError } = await supabase
        .from("hall")
        .select("*")
        .eq("owner_id", owner_id);

      if (hallError) {
        console.error("Error fetching halls:", hallError);
      } else {
        setHalls(ownerHalls || []);
      }
    };

    fetchHalls();
  }, [userId, navigate]);

  // fetch bookings whenever halls are loaded
  useEffect(() => {
    if (!halls.length) return;

    const fetchBookings = async () => {
      const hallIds = halls.map(h => h.hall_id);
      const { data, error } = await supabase
        .from("booking_by_owner")
        .select("*")
        .in("hall_id", hallIds)
        .order("booking_date", { ascending: false });

      if (error) console.error("Error fetching bookings:", error);
      else setBookings(data);
    };

    fetchBookings();
  }, [halls]);

  const handleChange = (e) => {
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleAddBooking = async () => {
    if (!halls.length) {
      alert("No halls found for this owner!");
      return;
    }

    const hall_id = halls[0].hall_id; // first hall by default

    if (!formData.name || !formData.phone || !formData.city || !formData.finalPrice || !formData.booking_date) {
      alert("Please fill all required fields!");
      return;
    }

    const { data, error } = await supabase
      .from("booking_by_owner")
      .insert([{
        hall_id,
        user_name: formData.name,
        user_phone: formData.phone,
        city: formData.city,
        description: formData.description,
        final_price: parseFloat(formData.finalPrice),
        booking_date: formData.booking_date
      }]);

    if (error) {
      console.error("Error adding booking:", error);
      alert("Failed to add booking. Check console.");
    } else {
      alert("Booking added successfully!");
      setFormData({
        name: "",
        phone: "",
        city: "",
        description: "",
        finalPrice: "",
        booking_date: ""
      });
      setBookings(prev => [{ hall_id, user_name: formData.name, user_phone: formData.phone, city: formData.city, description: formData.description, final_price: parseFloat(formData.finalPrice), booking_date: formData.booking_date, id: Date.now() }, ...prev]);
    }
  };

  const handleDeleteBooking = async (bookingId) => {
    if (!window.confirm("Are you sure you want to cancel this booking?")) return;

    const { error } = await supabase
      .from("booking_by_owner")
      .delete()
      .eq("id", bookingId);

    if (error) {
      alert("Failed to delete booking. Check console.");
      console.error(error);
    } else {
      setBookings(prev => prev.filter(b => b.id !== bookingId));
      alert("Booking cancelled successfully.");
    }
  };

  const handleEditBooking = (booking) => {
    setFormData({
      name: booking.user_name,
      phone: booking.user_phone,
      city: booking.city,
      description: booking.description,
      finalPrice: booking.final_price,
      booking_date: booking.booking_date
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleLogout = () => {
    sessionStorage.clear();
    navigate("/login");
  };
const filteredBookings = bookings.filter(b => {
  const matchName =
    searchName === "" ||
    b.user_name.toLowerCase().includes(searchName.toLowerCase());

  const matchPhone =
    searchPhone === "" ||
    b.user_phone.includes(searchPhone);

  const matchDate =
    searchDate === "" ||
    b.booking_date === searchDate;

  return matchName && matchPhone && matchDate;
});


  return (
    <div className="owner-details-page">

      {/* === NAVBAR === */}
      <nav className="navbar">
        <div className="navbar-left">
          <button onClick={() => navigate("/VenueOwnerPage", { state: { userId } })}>Profile</button>
          <button onClick={() => navigate("/visit-form", { state: { userId } })}>Visit Form</button>
          <button onClick={() => navigate("/search")}>Search</button>
          <button>Add Booking</button>
          <button onClick={() => navigate("/booking-details", { state: { userId } })}>See Booking Details</button>
        </div>
        <div className="navbar-right">
          <button className="logout-btn" onClick={handleLogout}>Logout</button>
        </div>
      </nav>

      <div className="booking-container">

        {/* Existing Bookings - Left */}
        <div className="booking-list">
            <div className="booking-filter">
<div className="booking-filters">
  <input
    type="text"
    placeholder="Search by name"
    value={searchName}
    onChange={(e) => setSearchName(e.target.value)}
  />

  <input
    type="text"
    placeholder="Search by phone"
    value={searchPhone}
    onChange={(e) => setSearchPhone(e.target.value)}
  />

  <input
    type="date"
    value={searchDate}
    onChange={(e) => setSearchDate(e.target.value)}
  />
</div>

</div>


          <h3>Existing Bookings</h3>
          {bookings.length === 0 ? (
            <p>No bookings yet.</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Phone</th>
                  <th>City</th>
                  <th>Description</th>
                  <th>Final Price</th>
                  <th>Booking Date</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredBookings.map(b => (
                  <tr key={b.id}>
                    <td>{b.user_name}</td>
                    <td>{b.user_phone}</td>
                    <td>{b.city}</td>
                    <td>{b.description}</td>
                    <td>{b.final_price}</td>
                    <td>{b.booking_date}</td>
                    <td>
                      <button className="edit" onClick={() => handleEditBooking(b)}>Edit</button>
                      <button className="cancel" onClick={() => handleDeleteBooking(b.id)}>Cancel</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Add Booking Form - Right */}
        <div className="add-booking-form">
          <h2>Add Booking</h2>

          <label>
            Name:
            <input type="text" name="name" value={formData.name} onChange={handleChange} />
          </label>

          <label>
            Phone:
            <input type="text" name="phone" value={formData.phone} onChange={handleChange} />
          </label>

          <label>
            City:
            <select name="city" value={formData.city} onChange={handleChange}>
              <option value="">Select a city</option>
              <option value="Ramallah">Ramallah</option>
              <option value="Nablus">Nablus</option>
              <option value="Hebron">Hebron</option>
              <option value="Jericho">Jericho</option>
              <option value="Bethlehem">Bethlehem</option>
              <option value="Jenin">Jenin</option>
              <option value="Tulkarm">Tulkarm</option>
              <option value="Qalqilya">Qalqilya</option>
              <option value="Jerusalem">Jerusalem</option>
              <option value="Gaza">Gaza</option>
              <option value="Rafah">Rafah</option>
              <option value="Khan Yunis">Khan Yunis</option>
            </select>
          </label>

          <label>
            Description / Notes:
            <textarea name="description" value={formData.description} onChange={handleChange}></textarea>
          </label>

          <label>
            Final Price:
            <input type="number" name="finalPrice" value={formData.finalPrice} onChange={handleChange} />
          </label>

          <label>
            Booking Date:
            <input type="date" name="booking_date" value={formData.booking_date} onChange={handleChange} />
          </label>

          <button type="button" onClick={handleAddBooking}>Add Booking</button>
        </div>

      </div>
    </div>
  );
}
