// Razorpay Checkout inside a WebView.
//
// Razorpay's native SDK isn't available in Expo Go, but its web checkout
// (checkout.js) works anywhere. We load a tiny HTML page that opens the
// checkout and sends the result back to React Native with postMessage:
//   { type: 'success', razorpay_order_id, razorpay_payment_id, razorpay_signature }
//   { type: 'failed', error }   (Razorpay keeps its modal open so the user can retry)
//   { type: 'dismiss' }         (user closed the checkout)
//   { type: 'load_error' }      (checkout.js couldn't load, e.g. no internet)
import { Linking, Modal, StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/ui';

function buildHtml(options) {
  // JSON.stringify keeps user-provided values (names etc.) safely escaped inside the script.
  const json = JSON.stringify(options).replace(/</g, '\\u003c');
  return `<!doctype html>
<html><head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<style>body{margin:0;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;color:#5B6B80}</style>
</head><body>
<p>Opening secure checkout…</p>
<script>
  function send(msg) { window.ReactNativeWebView.postMessage(JSON.stringify(msg)); }
</script>
<script src="https://checkout.razorpay.com/v1/checkout.js" onerror="send({type:'load_error'})"></script>
<script>
  (function () {
    if (typeof Razorpay === 'undefined') return send({ type: 'load_error' });
    var options = ${json};
    options.handler = function (res) { send(Object.assign({ type: 'success' }, res)); };
    options.modal = { ondismiss: function () { send({ type: 'dismiss' }); }, confirm_close: true };
    var rzp = new Razorpay(options);
    rzp.on('payment.failed', function (res) { send({ type: 'failed', error: res && res.error }); });
    rzp.open();
  })();
</script>
</body></html>`;
}

export default function RazorpayCheckout({ visible, options, onMessage }) {
  const insets = useSafeAreaInsets();
  if (!visible || !options) return null;

  const handle = (event) => {
    try {
      onMessage(JSON.parse(event.nativeEvent.data));
    } catch {
      // ignore anything that isn't our JSON
    }
  };

  return (
    <Modal visible animationType="slide" onRequestClose={() => onMessage({ type: 'dismiss' })}>
      <View style={[styles.root, { paddingTop: insets.top }]}>
        <WebView
          originWhitelist={['*']}
          source={{ html: buildHtml(options), baseUrl: 'https://checkout.razorpay.com' }}
          onMessage={handle}
          javaScriptEnabled
          domStorageEnabled
          setSupportMultipleWindows={false}
          startInLoadingState
          // UPI apps open via upi:// or intent:// links; hand those to Android.
          onShouldStartLoadWithRequest={(req) => {
            if (/^(https?|about|data|blob):/i.test(req.url)) return true;
            Linking.openURL(req.url).catch(() => {});
            return false;
          }}
          onError={() => onMessage({ type: 'load_error' })}
          renderLoading={() => (
            <View style={styles.loading}>
              <AppText muted>Opening secure checkout…</AppText>
            </View>
          )}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#fff' },
  loading: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' },
});
