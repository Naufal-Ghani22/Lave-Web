-- Slot yang diubah admin tidak lagi dianggap "dari pola", jadi tidak tertimpa saat pola diterapkan ulang
grant update (dari_pola) on public.slots to authenticated;
