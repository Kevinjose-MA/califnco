// Delivery address editor: search (Geoapify autocomplete), "use my location"
// (expo-location + reverse geocoding), and an OSM map with a draggable pin.
// Saves to users/{uid}.address, which checkout and service booking reuse.
import { Ionicons } from '@expo/vector-icons';
import { router, Stack } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import MapPicker from '@/components/MapPicker';
import { AppText, Button, Card, Input } from '@/components/ui';
import { radius, spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { autocomplete, DEFAULT_CENTER, getDeviceLocation, hasGeoapify, reverseGeocode } from '@/lib/geo';

export default function AddressScreen() {
  const { profile, updateProfile } = useAuth();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const mapRef = useRef(null);

  const saved = profile?.address || {};
  const [address, setAddress] = useState({
    line: saved.line || '',
    city: saved.city || '',
    state: saved.state || '',
    pincode: saved.pincode || '',
    lat: saved.lat ?? null,
    lng: saved.lng ?? null,
  });
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});

  const center = address.lat != null ? { lat: address.lat, lng: address.lng } : DEFAULT_CENTER;
  const set = (k) => (v) => setAddress((a) => ({ ...a, [k]: v }));

  // Debounced autocomplete (waits 350 ms after the last keystroke).
  // Short queries show no suggestions (see `visibleSuggestions`), so no reset needed here.
  const canSearch = hasGeoapify && query.trim().length >= 3;
  useEffect(() => {
    if (!canSearch) return undefined;
    const t = setTimeout(() => {
      setSearching(true);
      autocomplete(query, center)
        .then(setSuggestions)
        .catch(() => setSuggestions([]))
        .finally(() => setSearching(false));
    }, 350);
    return () => clearTimeout(t);
    // `center` changes as the pin moves; re-searching on every pin move isn't wanted.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, canSearch]);
  const visibleSuggestions = canSearch ? suggestions : [];

  /** Fill the form from coordinates (pin moved / GPS). Keeps typed values if lookup fails. */
  const fillFrom = async (lat, lng) => {
    setAddress((a) => ({ ...a, lat, lng }));
    if (!hasGeoapify) return;
    setResolving(true);
    try {
      const r = await reverseGeocode(lat, lng);
      if (r) setAddress({ line: r.line, city: r.city, state: r.state, pincode: r.pincode, lat, lng });
    } catch {
      /* offline or quota: user can type the address */
    } finally {
      setResolving(false);
    }
  };

  const useMyLocation = async () => {
    setLocating(true);
    try {
      const { lat, lng } = await getDeviceLocation();
      mapRef.current?.moveTo(lat, lng);
      await fillFrom(lat, lng);
    } catch (e) {
      Alert.alert('Location unavailable', e.message);
    } finally {
      setLocating(false);
    }
  };

  const pickSuggestion = (s) => {
    setAddress({ line: s.line, city: s.city, state: s.state, pincode: s.pincode, lat: s.lat, lng: s.lng });
    mapRef.current?.moveTo(s.lat, s.lng);
    setQuery('');
    setSuggestions([]);
  };

  const save = async () => {
    const e = {};
    if (address.line.trim().length < 5) e.line = 'Enter house/flat, street and area.';
    if (!address.city.trim()) e.city = 'Required';
    if (!address.state.trim()) e.state = 'Required';
    if (!/^[1-9]\d{5}$/.test(address.pincode.trim())) e.pincode = '6-digit pincode';
    setErrors(e);
    if (Object.keys(e).length) return;
    setSaving(true);
    try {
      await updateProfile({
        address: {
          line: address.line.trim(),
          city: address.city.trim(),
          state: address.state.trim(),
          pincode: address.pincode.trim(),
          lat: address.lat ?? null,
          lng: address.lng ?? null,
        },
      });
      router.back();
    } catch (err) {
      Alert.alert('Could not save address', err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Stack.Screen options={{ title: 'Delivery address' }} />
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          {/* Search */}
          {hasGeoapify ? (
            <View style={{ gap: spacing.sm }}>
              <Input
                icon="search"
                value={query}
                onChangeText={setQuery}
                placeholder="Search area, street or landmark"
                right={searching && canSearch ? <ActivityIndicator size="small" color={colors.primary} /> : null}
              />
              {visibleSuggestions.length > 0 && (
                <Card style={{ padding: 0, overflow: 'hidden' }}>
                  {visibleSuggestions.map((s, i) => (
                    <Pressable
                      key={`${s.lat},${s.lng},${i}`}
                      onPress={() => pickSuggestion(s)}
                      style={[styles.suggestion, i > 0 && { borderTopWidth: 1, borderTopColor: colors.border }]}>
                      <Ionicons name="location-outline" size={18} color={colors.primary} />
                      <AppText size="sm" style={{ flex: 1 }} numberOfLines={2}>{s.label}</AppText>
                    </Pressable>
                  ))}
                </Card>
              )}
            </View>
          ) : (
            <Card style={{ backgroundColor: colors.warningSoft, borderColor: colors.warningSoft }}>
              <AppText size="sm" style={{ color: colors.warning }}>
                Address search is off (no Geoapify key). Drag the pin and type your address below.
              </AppText>
            </Card>
          )}

          <Button title="Use my current location" icon="navigate" variant="secondary" loading={locating} onPress={useMyLocation} />

          <MapPicker
            ref={mapRef}
            initial={center}
            onMove={(lat, lng) => fillFrom(lat, lng)}
          />
          {resolving && <AppText size="xs" muted>Finding address for this pin…</AppText>}

          {/* Editable fields (filled automatically, can be corrected) */}
          <Card style={{ gap: spacing.md }}>
            <Input label="House / flat, street, area" value={address.line} onChangeText={set('line')} placeholder="12, MG Road, near City Mall" error={errors.line} multiline />
            <View style={{ flexDirection: 'row', gap: spacing.md }}>
              <Input style={{ flex: 1 }} label="City" value={address.city} onChangeText={set('city')} error={errors.city} />
              <Input style={{ flex: 1 }} label="State" value={address.state} onChangeText={set('state')} error={errors.state} />
            </View>
            <Input label="Pincode" value={address.pincode} onChangeText={set('pincode')} keyboardType="number-pad" maxLength={6} error={errors.pincode} />
            {address.lat != null && (
              <AppText size="xs" muted>
                📍 {address.lat.toFixed(5)}, {address.lng.toFixed(5)}
              </AppText>
            )}
          </Card>
        </ScrollView>

        <View style={[styles.bar, { backgroundColor: colors.card, borderTopColor: colors.border, paddingBottom: spacing.md + insets.bottom }]}>
          <Button title="Save address" icon="checkmark-circle-outline" loading={saving} onPress={save} />
        </View>
      </KeyboardAvoidingView>
    </>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, gap: spacing.md, paddingBottom: 120 },
  suggestion: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md, borderRadius: radius.sm },
  bar: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, borderTopWidth: 1 },
});
