/**
 * Membersihkan input user sebelum di-interpolasi ke argumen filter PostgREST
 * seperti `.or("name.ilike.%<term>%")`. Tanpa escaping, karakter seperti
 * `,` dan `(` bisa dipakai untuk menambah filter lain yang berjalan di bawah
 * RLS pemanggil — walaupun RLS tetap menolak baris milik user lain, hasil
 * query jadi tidak terduga dan menjadi vektor filter-injection.
 *
 * Karakter yang di-strip:
 *   `,` `(` `)` — pemisah dan grouping sintaks PostgREST.
 * Karakter yang di-escape ke `\<char>` (karena bermakna wildcard di ilike):
 *   `%` `_` `*`
 * Backslash sendiri di-double-escape agar aman diembed ke Postgres LIKE.
 */
export function escapePgrstLikeTerm(raw: string): string {
  return raw
    .replace(/[,()]/g, "")
    .replace(/\\/g, "\\\\")
    .replace(/[%_*]/g, (c) => `\\${c}`)
    .trim();
}
