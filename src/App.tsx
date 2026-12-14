import Management from "./pages/Admin/Management";
import CalendarManager from "./pages/Admin/CalendarManager";
import OrdersManager from "./pages/Admin/OrdersManager";
import { useEffect } from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import { handleAndStoreLocation } from "./hooks/locationHandler";

import AppLayout from "./layout/AppLayout";
import AppLayoutClient from "./pages/Client/layout/AppLayoutClient";
import { ScrollToTop } from "./components/common/ScrollToTop";

import Home from "./pages/Admin/Dashboard/Home";
import Club from "./pages/Admin/Club/Club";
import Revenue from "./pages/Admin/Revenue/Revenue";
import RevenueAnalysis from "./pages/Admin/Revenue/RevenueAnalysis";
import ClubAdd from "./pages/Admin/Club/ClubAdd/ClubAdd";
import ClubUpdate from "./pages/Admin/Club/ClubUpdate/ClubUpdate";

import HomePage from "./pages/Client/HomePage/HomePage";
import Pitch from "./pages/Client/Pitch/Pitch";
import DetailPitch from "./pages/Client/DetailPitch/DetailPitch";
import BookingPitch from "./pages/Client/BookingPitch/BookingPitch";
import Booked from "./pages/Client/Booked/Booked";
import Payment from "./pages/Client/Payment/Payment";
import PaymentResult from "./pages/Client/Payment/PaymentResult/PaymentResult";
import BookingHistory from "./pages/Client/BookingHistory/BookingHistory";
import Profile from "./pages/Client/Profile/Profile";
import Maps from "./pages/Client/Maps/ClubMap";
import ContactPage from "./pages/Client/Contact/Contact";

import SignIn from "./pages/AuthPages/SignIn";
import SignUp from "./components/auth/SignUpForm";
import NotFound from "./pages/OtherPage/NotFound";
import ProtectedRoute from "./authentication/authentication";
import PredictionDashboard from "./pages/Admin/AI/PredictionDashboard";
import AIPlayground from "./pages/Admin/AI/AIPlayground";
import ClubModerationPage from "./pages/Admin/Moderation/ClubModerationPage";

export default function App() {
  useEffect(() => {
    handleAndStoreLocation();
  }, []);

  return (
    <Router>
      <ScrollToTop />
      <Routes><Route
          element={<ProtectedRoute allowedRoles={["Admin", "Owner"]} />}
        >
          <Route path="/admin" element={<AppLayout />}>
            <Route index element={<Home />} />
            <Route path="orders" element={<OrdersManager />} />
            <Route path="clubs" element={<Club />} />
            <Route path="pitch" element={<CalendarManager />} />
            <Route path="calendar" element={<CalendarManager />} />
            <Route element={<ProtectedRoute allowedRoles={["Admin"]} />}><Route path="users" element={<Management key="users" kind="users" />} /><Route path="roles" element={<Management key="roles" kind="roles" />} /><Route path="permissions" element={<Management key="permissions" kind="permissions" />} /></Route>
            <Route path="revenue" element={<Revenue />} />
            <Route
              element={<ProtectedRoute allowedRoles={["Admin"]} />}
            >
              <Route path="revenue-analysis" element={<RevenueAnalysis />} />
            </Route>
            <Route path="clubs/add" element={<ClubAdd />} />
            <Route path="clubs/details/:id" element={<ClubUpdate />} />
            <Route path="moderation" element={<ClubModerationPage />} />
            <Route path="predict" element={<PredictionDashboard />} />
            <Route path="ai-playground" element={<AIPlayground />} />
          </Route>
        </Route>

        <Route element={<AppLayoutClient />}>
          <Route index path="/" element={<HomePage />} />
          <Route path="/pitch" element={<Pitch />} />
          <Route path="/detailpitch/:id" element={<DetailPitch />} />
          <Route path="/bookingpitch/:id" element={<BookingPitch />} />
          <Route path="/payment" element={<Payment />} />
          <Route path="/payment-success" element={<PaymentResult />} />
          <Route path="/payment-failed" element={<PaymentResult />} />
          <Route path="/booked" element={<Booked />} />
          <Route path="/maps" element={<Maps />} />
          <Route path="contact" element={<ContactPage />} />

          <Route path="/booking-history" element={<BookingHistory />} />
          <Route path="/profile" element={<Profile />} />
        </Route>

        <Route path="/signup" element={<SignUp />} />
        <Route path="/signin" element={<SignIn />} />

        {/* Fallback */}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Router>
  );
}
