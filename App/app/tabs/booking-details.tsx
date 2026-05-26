import React, { useEffect, useMemo, useState } from 'react';
import {
  SafeAreaView,
  StyleSheet,
  Text,
  View,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { getToken } from '../lib/auth';
import { BACKEND_BASE_URL } from '../lib/backend';

export default function BookingDetailsScreen() {
  const params = useLocalSearchParams<{ booking_code?: string }>();
  const bookingCode = String(params.booking_code || '').trim();
  const [bookings, setBookings] = useState<Array<{ booking: any; details: any[] }>>([]);
  const [booking, setBooking] = useState<any | null>(null);
  const [details, setDetails] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const token = useMemo(() => getToken(), []);

  async function loadBooking(code: string) {
    setLoading(true);
    setError(null);
    setBooking(null);
    setDetails([]);
    setBookings([]);

    try {
      const response = await fetch(`${BACKEND_BASE_URL}/api/bookings/code/${encodeURIComponent(code)}`);
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || 'Không lấy được chi tiết booking');
      }

      setBooking(data.booking);
      setDetails(data.details ?? []);
    } catch (err: any) {
      setError(err?.message || 'Lỗi khi tải dữ liệu booking.');
    } finally {
      setLoading(false);
    }
  }

  async function loadAllBookings(token: string) {
    setLoading(true);
    setError(null);
    setBooking(null);
    setDetails([]);
    setBookings([]);

    try {
      const response = await fetch(`${BACKEND_BASE_URL}/api/bookings`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || 'Không lấy được danh sách booking');
      }

      if (!Array.isArray(data)) {
        throw new Error('Dữ liệu booking không hợp lệ');
      }

      const bookingsWithDetails = await Promise.all(
        data.map(async (item: any) => {
          const detailsRes = await fetch(`${BACKEND_BASE_URL}/api/bookings/${item.booking_id}`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          const detailsData = await detailsRes.json();
          if (!detailsRes.ok) {
            throw new Error(detailsData?.error || 'Không lấy được chi tiết booking');
          }
          return {
            booking: detailsData.booking,
            details: detailsData.details ?? [],
          };
        })
      );

      setBookings(bookingsWithDetails);
    } catch (err: any) {
      setError(err?.message || 'Lỗi khi tải danh sách booking.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (token) {
      loadAllBookings(token);
    } else if (bookingCode) {
      loadBooking(bookingCode);
    }
  }, [bookingCode, token]);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Xem chi tiết booking</Text>
        <Text style={styles.subtitle}>
          Trang này sẽ tự động hiển thị chi tiết booking khi mở với mã booking trong URL.
          Nếu đã đăng nhập, trang này vẫn hoạt động bình thường.
        </Text>

        {token ? (
          <Text style={styles.note}>Bạn đã đăng nhập. Hiển thị tất cả booking của bạn.</Text>
        ) : bookingCode ? (
          <Text style={styles.note}>Đang hiển thị chi tiết booking cho mã: {bookingCode}</Text>
        ) : (
          <Text style={styles.note}>Không có mã booking. Vui lòng mở trang với `booking_code` trong URL.</Text>
        )}

        {error ? <Text style={styles.error}>{error}</Text> : null}

        {token ? (
          bookings.length > 0 ? (
            bookings.map((item, index) => (
              <View key={`${item.booking.booking_id}-${index}`} style={styles.card}>
                <Text style={styles.sectionTitle}>Booking #{item.booking.booking_id}</Text>
                <Text style={styles.field}>Mã code: {item.booking.booking_code}</Text>
                <Text style={styles.field}>Trạng thái: {item.booking.status}</Text>
                <Text style={styles.field}>Tổng tiền: {item.booking.total_amount ?? '—'}</Text>
                <Text style={styles.field}>Đặt cọc: {item.booking.deposit_amount ?? '—'}</Text>
                <Text style={styles.field}>Khách: {item.booking.full_name ?? '—'}</Text>
                <Text style={styles.field}>Email: {item.booking.email_contact ?? '—'}</Text>
                <Text style={styles.field}>SĐT: {item.booking.phone ?? '—'}</Text>
                <Text style={styles.field}>Ghi chú: {item.booking.notes ?? 'Không có'}</Text>

                {item.details.length > 0 ? (
                  <View style={styles.detailBlock}>
                    <Text style={styles.sectionTitle}>Chi tiết phòng</Text>
                    {item.details.map((detail, detailIndex) => (
                      <View key={detailIndex} style={styles.detailItem}>
                        <Text style={styles.field}>Phòng: {detail.room_number}</Text>
                        <Text style={styles.field}>Loại: {detail.room_type_name}</Text>
                        <Text style={styles.field}>Nhận phòng: {detail.check_in_date}</Text>
                        <Text style={styles.field}>Trả phòng: {detail.check_out_date}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}
              </View>
            ))
          ) : (
            <Text style={styles.note}>Không có booking nào hoặc đang tải danh sách booking.</Text>
          )
        ) : booking ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Thông tin booking</Text>
            <Text style={styles.field}>Mã code: {booking.booking_code}</Text>
            <Text style={styles.field}>Trạng thái: {booking.status}</Text>
            <Text style={styles.field}>Tổng tiền: {booking.total_amount ?? '—'}</Text>
            <Text style={styles.field}>Đặt cọc: {booking.deposit_amount ?? '—'}</Text>
            <Text style={styles.field}>Khách: {booking.full_name ?? '—'}</Text>
            <Text style={styles.field}>Email: {booking.email_contact ?? '—'}</Text>
            <Text style={styles.field}>SĐT: {booking.phone ?? '—'}</Text>
            <Text style={styles.field}>Ghi chú: {booking.notes ?? 'Không có'}</Text>
          </View>
        ) : null}

        {details.length > 0 ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Chi tiết phòng</Text>
            {details.map((item, index) => (
              <View key={index} style={styles.detailItem}>
                <Text style={styles.field}>Phòng: {item.room_number}</Text>
                <Text style={styles.field}>Loại: {item.room_type_name}</Text>
                <Text style={styles.field}>Nhận phòng: {item.check_in_date}</Text>
                <Text style={styles.field}>Trả phòng: {item.check_out_date}</Text>
              </View>
            ))}
          </View>
        ) : null}

        {!token && !booking && !error && !loading ? (
          <Text style={styles.note}>
            Mở trang này với `booking_code` trong URL để xem chi tiết đặt phòng. Ví dụ: /tabs/booking-details?booking_code=ABC123.
          </Text>
        ) : null}

        <Text style={styles.footer}>
          {token ? 'Bạn đang đăng nhập.' : 'Bạn chưa đăng nhập. Vẫn xem được chi tiết bằng mã booking.'}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0b1220' },
  container: { padding: 16, gap: 16 },
  title: { color: '#e5e7eb', fontSize: 20, fontWeight: '800' },
  subtitle: { color: '#94a3b8', fontSize: 14, fontWeight: '700', lineHeight: 20 },
  card: { backgroundColor: '#111827', borderRadius: 16, padding: 16, gap: 12 },
  label: { color: '#cbd5e1', fontSize: 13, fontWeight: '700' },
  sectionTitle: { color: '#e2e8f0', fontSize: 16, fontWeight: '800' },
  field: { color: '#e5e7eb', fontWeight: '600', marginBottom: 4 },
  detailBlock: { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#334155', gap: 12 },
  detailItem: { paddingVertical: 8 },
  note: { color: '#94a3b8', fontSize: 13, fontWeight: '600', lineHeight: 18 },
  footer: { color: '#cbd5e1', fontSize: 12, fontWeight: '600', marginTop: 8 },
  error: { color: '#fecaca', fontSize: 13, fontWeight: '800' },
});

