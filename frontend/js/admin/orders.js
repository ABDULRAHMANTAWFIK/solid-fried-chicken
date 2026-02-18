async function updateStatus(orderId) {
  const newStatus = document.getElementById('status-select').value;
  const res = await fetch(`/api/admin/orders/${orderId}/status`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('token')}` },
    body: JSON.stringify({ newStatus })
  });
  const result = await res.json();
  if (result.success) {
    alert('تم تحديث الحالة');
    // Optionally show WhatsApp result
    if (result.whatsapp.skipped) {
      // Show click‑to‑WhatsApp link
      window.open(result.whatsapp.clickToWhatsAppLink, '_blank');
    }
  }
}