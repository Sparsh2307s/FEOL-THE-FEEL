-- FEOL shipping integration migration
alter table public.orders
  add column if not exists shiprocket_shipment_id text;

create index if not exists orders_shiprocket_shipment_id_idx
  on public.orders (shiprocket_shipment_id)
  where shiprocket_shipment_id is not null;
