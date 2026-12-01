// OpenStreetMap + Leaflet inside a WebView, with a draggable pin.
// No Google Maps SDK (and no billing account) needed, and it works in Expo Go.
//
// RN -> map:  injectJavaScript('setPos(lat, lng)') when the address changes elsewhere
// map -> RN:  postMessage({ type: 'move', lat, lng }) when the pin is dragged or the map tapped
import { forwardRef, useImperativeHandle, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';

import { radius } from '@/constants/theme';
import { useTheme } from '@/context/ThemeContext';
import { TILE_URL } from '@/lib/geo';

function buildHtml(lat, lng, tileUrl) {
  return `<!doctype html><html><head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>html,body,#map{margin:0;height:100%;} .hint{position:absolute;z-index:999;top:8px;left:50%;transform:translateX(-50%);background:#fff;padding:4px 10px;border-radius:999px;font:12px sans-serif;color:#0F1B2D;box-shadow:0 1px 4px rgba(0,0,0,.2)}</style>
</head><body>
<div id="map"></div><div class="hint">Drag the pin or tap the map</div>
<script>
  var send = function (m) { window.ReactNativeWebView.postMessage(JSON.stringify(m)); };
  var map = L.map('map', { zoomControl: true, attributionControl: true }).setView([${lat}, ${lng}], 16);
  L.tileLayer(${JSON.stringify(tileUrl)}, { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }).addTo(map);
  var marker = L.marker([${lat}, ${lng}], { draggable: true }).addTo(map);
  marker.on('dragend', function () { var p = marker.getLatLng(); send({ type: 'move', lat: p.lat, lng: p.lng }); });
  map.on('click', function (e) { marker.setLatLng(e.latlng); send({ type: 'move', lat: e.latlng.lat, lng: e.latlng.lng }); });
  window.setPos = function (la, ln) { marker.setLatLng([la, ln]); map.setView([la, ln], Math.max(map.getZoom(), 16)); };
  send({ type: 'ready' });
</script></body></html>`;
}

const MapPicker = forwardRef(function MapPicker({ initial, onMove, height = 260 }, ref) {
  const { colors } = useTheme();
  const webRef = useRef(null);
  // Build the page once; later position changes go through setPos() so the map doesn't reload.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const html = useMemo(() => buildHtml(initial.lat, initial.lng, TILE_URL), []);

  useImperativeHandle(ref, () => ({
    moveTo: (lat, lng) => webRef.current?.injectJavaScript(`window.setPos && window.setPos(${Number(lat)}, ${Number(lng)}); true;`),
  }));

  return (
    <View style={[styles.wrap, { height, borderColor: colors.border }]}>
      <WebView
        ref={webRef}
        originWhitelist={['*']}
        source={{ html, baseUrl: 'https://aquapure.app' }}
        onMessage={(e) => {
          try {
            const msg = JSON.parse(e.nativeEvent.data);
            if (msg.type === 'move') onMove(msg.lat, msg.lng);
          } catch {
            /* ignore */
          }
        }}
        // Let Leaflet handle pans/zooms instead of the surrounding ScrollView.
        nestedScrollEnabled
        setBuiltInZoomControls={false}
        javaScriptEnabled
        domStorageEnabled
      />
    </View>
  );
});

export default MapPicker;

const styles = StyleSheet.create({
  wrap: { borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1 },
});
