// Customer notifications (FCM push, EmailJS email, TextBee SMS).
// Every channel fails gracefully: errors are logged and swallowed so a
// notification problem can NEVER break order placement.
//
// Step 4: placeholder that only logs. Real channels are wired up in step 7.

async function notifyOrderPlaced(orderId) {
  console.log(`[notify] order placed: ${orderId} (channels added in step 7)`);
}

async function notifyOrderStatus(orderId, status) {
  console.log(`[notify] order ${orderId} -> ${status} (channels added in step 7)`);
}

module.exports = { notifyOrderPlaced, notifyOrderStatus };
