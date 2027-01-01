grant execute on function book_slot(text, date, time, uuid[], text, text, uuid) to service_role;
revoke execute on function book_slot(text, date, time, uuid[], text, text, uuid) from anon, authenticated;
