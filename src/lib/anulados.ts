/** SQL que copia pagos a payments_anulados antes de borrarlos. Primer argumento: el motivo. */
export const copiarAnulados = (donde: 'id = ?' | 'client_id = ?') => `
  INSERT INTO payments_anulados (id, client_id, amount, period, method, status, notes, created_at, archived, motivo, anulado_at)
  SELECT id, client_id, amount, period, method, status, notes, created_at, archived, ?, datetime('now')
  FROM payments WHERE ${donde}`
