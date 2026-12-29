-- Ningún monto pasa de 100.000.000, que además queda lejos del máximo de un integer.
-- `not valid`: las filas que ya existen no se revisan; el límite rige para lo que se guarde desde ahora.
alter table public.receipts add constraint receipts_amount_limit
  check (total <= 100000000 and subtotal <= 100000000 and discount_total >= -100000000) not valid;
alter table public.items add constraint items_amount_limit
  check (line_total between -100000000 and 100000000) not valid;
