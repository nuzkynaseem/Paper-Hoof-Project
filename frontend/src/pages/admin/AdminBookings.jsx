import React, { useState, useEffect } from "react";
import {
  Calendar,
  Clock,
  Building2,
  Instagram,
  CheckCircle,
  Clock3,
  Archive,
  Search,
  Mail,
  Phone,
  ExternalLink,
  RefreshCw,
  AlertTriangle,
} from "lucide-react";
import { API_BASE } from "../../utils/api";
import PaperHoofSelect from "../../components/ui/PaperHoofSelect";

export default function AdminBookings({ showToast }) {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [updatingId, setUpdatingId] = useState(null);
  const [syncingId, setSyncingId] = useState(null);

  useEffect(() => {
    fetchBookings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchBookings = async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const currentToken = localStorage.getItem("paperhoof_admin_token");
      if (!currentToken) {
        window.location.href = "/admin/login";
        return;
      }

      const res = await fetch(`${API_BASE}/bookings`, {
        headers: { Authorization: `Bearer ${currentToken}` },
      });

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        if (
          res.status === 401 ||
          (data?.detail && String(data.detail).toLowerCase().includes("unauthorized"))
        ) {
          localStorage.removeItem("paperhoof_admin_token");
          localStorage.removeItem("paperhoof_admin_user");
          if (showToast) {
            showToast(
              "error",
              "Session Expired",
              "Your login session has expired. Redirecting to login..."
            );
          }
          setTimeout(() => {
            window.location.href = "/admin/login";
          }, 1500);
          return;
        }
        throw new Error(data?.detail || `Server returned error (${res.status})`);
      }

      setBookings(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Failed to load bookings:", err);
      setFetchError(err.message || "Failed to load bookings");
      setBookings([]);
      if (showToast) {
        showToast("error", "Failed to load bookings", err.message);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = async (bookingId, newStatus, clientName) => {
    setUpdatingId(bookingId);
    try {
      const currentToken = localStorage.getItem("paperhoof_admin_token");
      const res = await fetch(
        `${API_BASE}/bookings/${bookingId}/status?status=${newStatus}`,
        {
          method: "PATCH",
          headers: { Authorization: `Bearer ${currentToken}` },
        }
      );

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        if (res.status === 401) {
          localStorage.removeItem("paperhoof_admin_token");
          localStorage.removeItem("paperhoof_admin_user");
          if (showToast) showToast("error", "Session Expired", "Please log in again.");
          setTimeout(() => {
            window.location.href = "/admin/login";
          }, 1500);
          return;
        }
        throw new Error(err.detail || "Failed to update status");
      }

      setBookings((prev) =>
        (Array.isArray(prev) ? prev : []).map((b) =>
          b.id === bookingId ? { ...b, status: newStatus } : b
        )
      );
      if (showToast) {
        showToast(
          "success",
          `Booking ${newStatus}`,
          `${clientName}'s session marked as ${newStatus}.`
        );
      }
    } catch (err) {
      if (showToast) showToast("error", "Update failed", err.message);
    } finally {
      setUpdatingId(null);
    }
  };

  const handleSyncCalendar = async (bookingId, clientName) => {
    setSyncingId(bookingId);
    try {
      const currentToken = localStorage.getItem("paperhoof_admin_token");
      const res = await fetch(`${API_BASE}/bookings/${bookingId}/sync-calendar`, {
        method: "POST",
        headers: { Authorization: `Bearer ${currentToken}` },
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 401) {
          localStorage.removeItem("paperhoof_admin_token");
          localStorage.removeItem("paperhoof_admin_user");
          if (showToast) showToast("error", "Session Expired", "Please log in again.");
          setTimeout(() => {
            window.location.href = "/admin/login";
          }, 1500);
          return;
        }
        throw new Error(data.detail || "Calendar sync failed");
      }

      setBookings((prev) =>
        (Array.isArray(prev) ? prev : []).map((b) =>
          b.id === bookingId ? { ...b, gcalResult: data.gcalResult } : b
        )
      );
      if (showToast) {
        showToast(
          "success",
          "Calendar Synced",
          `${clientName}'s session is now synced to paperhoof@gmail.com's calendar.`
        );
      }
    } catch (err) {
      if (showToast) showToast("error", "Calendar Sync Error", err.message);
    } finally {
      setSyncingId(null);
    }
  };

  const safeBookings = Array.isArray(bookings) ? bookings : [];

  const filteredBookings = safeBookings.filter((b) => {
    if (!b) return false;
    const first = b.firstName || "";
    const last = b.lastName || "";
    const email = b.email || "";
    const company = b.company || "";
    const service = b.service || "";
    const matchesSearch =
      `${first} ${last} ${email} ${company} ${service}`
        .toLowerCase()
        .includes((searchTerm || "").toLowerCase());
    const matchesStatus = statusFilter === "all" || b.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#123524]">Client Session Bookings</h1>
          <p className="text-sm text-gray-600">
            Review consultation appointments, client budget estimates, and contact requests submitted through the website.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-3 text-gray-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search clients..."
              className="custom-input pl-9 text-xs w-48 sm:w-64"
            />
          </div>

          <div className="w-44">
            <PaperHoofSelect
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              options={[
                { value: "all", label: "All Statuses" },
                { value: "pending", label: "Pending" },
                { value: "confirmed", label: "Confirmed" },
                { value: "archived", label: "Archived" },
              ]}
            />
          </div>

          <button
            onClick={fetchBookings}
            disabled={loading}
            className="p-2 rounded-xl bg-white border border-gray-200 text-gray-700 hover:text-[#123524] hover:border-[#123524] transition-all shadow-sm cursor-pointer disabled:opacity-50"
            title="Refresh bookings"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Bookings Stats Single Row (3 Columns Side by Side) */}
      <div className="bookings-stats-grid">
        <div className="stat-card p-4 h-full flex flex-col justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-gray-500">
            Total Bookings
          </span>
          <div className="text-3xl font-extrabold text-[#123524]">{safeBookings.length}</div>
        </div>
        <div className="stat-card p-4 h-full flex flex-col justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-amber-700">
            Pending Review
          </span>
          <div className="text-3xl font-extrabold text-amber-600">
            {safeBookings.filter((b) => b && b.status === "pending").length}
          </div>
        </div>
        <div className="stat-card p-4 h-full flex flex-col justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#166534]">
            Confirmed Sessions
          </span>
          <div className="text-3xl font-extrabold text-[#166534]">
            {safeBookings.filter((b) => b && b.status === "confirmed").length}
          </div>
        </div>
      </div>

      {/* Error state if fetch failed */}
      {fetchError && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-red-600 shrink-0" />
            <span className="text-sm font-medium">
              Error loading bookings: {fetchError}
            </span>
          </div>
          <button
            onClick={fetchBookings}
            className="px-3 py-1 bg-white border border-red-300 rounded-lg text-xs font-bold text-red-700 hover:bg-red-100 transition-colors cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Bookings List Table */}
      <div className="editor-card p-0 overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-gray-500 font-medium">
            <div className="flex items-center justify-center gap-2">
              <RefreshCw className="w-4 h-4 animate-spin text-[#123524]" />
              <span>Loading booking records...</span>
            </div>
          </div>
        ) : filteredBookings.length === 0 ? (
          <div className="p-12 text-center text-gray-500 font-medium">
            No bookings found matching your filter criteria.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-gray-700">
              <thead className="bg-[#f9fafb] text-xs uppercase tracking-wider text-[#374151] border-b border-gray-200">
                <tr>
                  <th className="p-4 font-bold">Client</th>
                  <th className="p-4 font-bold">Date & Time Slot</th>
                  <th className="p-4 font-bold">Google Calendar</th>
                  <th className="p-4 font-bold">Service & Budget</th>
                  <th className="p-4 font-bold">Contact & Socials</th>
                  <th className="p-4 font-bold">Status</th>
                  <th className="p-4 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white">
                {filteredBookings.map((item) => {
                  const clientName = `${item.firstName || ""} ${item.lastName || ""}`.trim() || "Client";
                  const hasGcalEvent = Boolean(item.gcalResult?.eventId || item.gcalResult?.eventLink);

                  return (
                    <tr key={item.id} className="hover:bg-[#f0fdf4]/50 transition-colors">
                      {/* Client Info */}
                      <td className="p-4">
                        <div className="font-bold text-[#123524]">{clientName}</div>
                        {item.company && (
                          <div className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                            <Building2 className="w-3 h-3 text-[#166534]" />
                            <span>{item.company}</span>
                          </div>
                        )}
                        {item.notes && (
                          <div className="text-xs text-gray-400 mt-1 italic max-w-xs truncate" title={item.notes}>
                            Note: "{item.notes}"
                          </div>
                        )}
                      </td>

                      {/* Date & Time */}
                      <td className="p-4">
                        <div className="flex items-center gap-1.5 text-[#166534] font-semibold">
                          <Calendar className="w-3.5 h-3.5" />
                          <span>{item.dateStr || "No date"}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-gray-500 mt-1">
                          <Clock className="w-3.5 h-3.5" />
                          <span>{item.timeSlot || "No time"}</span>
                        </div>
                      </td>

                      {/* Google Calendar Sync Status & Action */}
                      <td className="p-4">
                        {hasGcalEvent ? (
                          <div className="flex flex-col items-start gap-1">
                            <a
                              href={item.gcalResult.eventLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold bg-[#e8f5e9] text-[#1b5e20] hover:bg-[#c8e6c9] border border-[#a5d6a7] transition-all shadow-2xs"
                              title="Open event in paperhoof@gmail.com calendar"
                            >
                              <Calendar className="w-3.5 h-3.5 text-[#2e7d32]" />
                              <span>Synced</span>
                              <ExternalLink className="w-3 h-3 opacity-70" />
                            </a>
                            <span className="text-[10px] text-gray-400 font-mono">
                              paperhoof@gmail.com
                            </span>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleSyncCalendar(item.id, clientName)}
                            disabled={syncingId === item.id}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-300 transition-all cursor-pointer disabled:opacity-50 shadow-2xs"
                            title="Sync this session to paperhoof@gmail.com Google Calendar"
                          >
                            {syncingId === item.id ? (
                              <>
                                <RefreshCw className="w-3 h-3 animate-spin text-amber-700" />
                                <span>Syncing...</span>
                              </>
                            ) : (
                              <>
                                <Calendar className="w-3.5 h-3.5 text-amber-700" />
                                <span>Sync to Calendar</span>
                              </>
                            )}
                          </button>
                        )}
                      </td>

                      {/* Service & Budget */}
                      <td className="p-4">
                        <span className="px-2.5 py-1 rounded-md bg-[#f0fdf4] border border-[#bbf7d0] text-[#166534] text-xs font-semibold">
                          {item.service || "Brand Consultation"}
                        </span>
                        {item.budget && (
                          <div className="text-xs text-gray-500 mt-1 font-mono">
                            Budget: {item.budget}
                          </div>
                        )}
                        {item.hearAbout && (
                          <div className="text-[11px] text-gray-400 mt-0.5">
                            Via: {item.hearAbout}
                          </div>
                        )}
                      </td>

                      {/* Contact & Socials */}
                      <td className="p-4 space-y-1 text-xs">
                        {item.email && (
                          <div className="flex items-center gap-1.5">
                            <Mail className="w-3.5 h-3.5 text-gray-400" />
                            <a
                              href={`mailto:${item.email}`}
                              className="text-[#123524] hover:underline font-medium"
                            >
                              {item.email}
                            </a>
                          </div>
                        )}
                        {item.phone && (
                          <div className="flex items-center gap-1.5 text-gray-600">
                            <Phone className="w-3.5 h-3.5 text-gray-400" />
                            <a
                              href={`tel:${item.phone}`}
                              className="hover:underline text-gray-700"
                            >
                              {item.phone}
                            </a>
                          </div>
                        )}
                        {item.instagram && (
                          <div className="flex items-center gap-1.5 text-[#be185d]">
                            <Instagram className="w-3.5 h-3.5" />
                            <a
                              href={`https://instagram.com/${item.instagram.replace("@", "")}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="hover:underline"
                            >
                              @{item.instagram.replace("@", "")}
                            </a>
                          </div>
                        )}
                      </td>

                      {/* Status Badge */}
                      <td className="p-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                            item.status === "confirmed"
                              ? "bg-[#f0fdf4] text-[#166534] border border-[#bbf7d0]"
                              : item.status === "archived"
                              ? "bg-gray-100 text-gray-600 border border-gray-200"
                              : "bg-amber-50 text-amber-700 border border-amber-200"
                          }`}
                        >
                          {item.status || "pending"}
                        </span>
                      </td>

                      {/* Action Controls */}
                      <td className="p-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => handleStatusChange(item.id, "confirmed", clientName)}
                            disabled={updatingId === item.id}
                            className="p-1.5 rounded-lg hover:bg-emerald-100 text-[#166534] transition-colors cursor-pointer"
                            title="Mark Confirmed"
                          >
                            <CheckCircle className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleStatusChange(item.id, "pending", clientName)}
                            disabled={updatingId === item.id}
                            className="p-1.5 rounded-lg hover:bg-amber-100 text-amber-600 transition-colors cursor-pointer"
                            title="Mark Pending"
                          >
                            <Clock3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleStatusChange(item.id, "archived", clientName)}
                            disabled={updatingId === item.id}
                            className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500 transition-colors cursor-pointer"
                            title="Archive Booking"
                          >
                            <Archive className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
