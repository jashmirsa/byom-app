-- TicketBro follow-up: read-only price quote so the payment step charges the server-computed total
-- (post sale-window validation and promo discount) before the order is written.

create or replace function public.ticketbro_quote(p_slug text, p_items jsonb, p_promo_code text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_event public.ticketbro_events;
  v_is_owner boolean;
  v_item jsonb;
  v_tier public.ticketbro_tiers;
  v_qty integer;
  v_sold bigint;
  v_subtotal integer := 0;
  v_eligible integer := 0;
  v_discount integer := 0;
  v_promo public.ticketbro_promo_codes;
  v_has_promo boolean := nullif(btrim(coalesce(p_promo_code, '')), '') is not null;
begin
  select * into v_event from public.ticketbro_events where slug = lower(p_slug) limit 1;
  if not found then
    raise exception 'This event could not be found.';
  end if;

  v_is_owner := auth.uid() is not null and v_event.user_id = auth.uid();
  if not v_event.is_published and not v_is_owner then
    raise exception 'Event not live yet.';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Choose at least one ticket.';
  end if;

  if v_has_promo then
    select * into v_promo
    from public.ticketbro_promo_codes
    where event_id = v_event.id and code = upper(btrim(p_promo_code));
    if not found then
      raise exception 'That promo code is not valid.';
    end if;
    if (v_promo.valid_from is not null and now() < v_promo.valid_from)
      or (v_promo.valid_until is not null and now() > v_promo.valid_until) then
      raise exception 'That promo code is not active right now.';
    end if;
    if v_promo.max_redemptions is not null and v_promo.redemptions >= v_promo.max_redemptions then
      raise exception 'That promo code has been fully redeemed.';
    end if;
  end if;

  for v_item in select value from jsonb_array_elements(p_items) loop
    v_qty := (v_item->>'quantity')::integer;
    if v_qty is null or v_qty < 1 or v_qty > 20 then
      raise exception 'Choose between 1 and 20 tickets per tier.';
    end if;

    select * into v_tier
    from public.ticketbro_tiers
    where id = (v_item->>'tier_id')::uuid and event_id = v_event.id;
    if not found then
      raise exception 'One of the ticket tiers is no longer available.';
    end if;

    if v_tier.is_hidden or v_tier.is_closed then
      raise exception '% is not on sale.', v_tier.name;
    end if;
    if (v_tier.sales_start is not null and now() < v_tier.sales_start)
      or (v_tier.sales_end is not null and now() > v_tier.sales_end) then
      raise exception '% sales are not open right now.', v_tier.name;
    end if;

    if v_tier.quantity_cap is not null then
      select count(*) into v_sold from public.ticketbro_issued_tickets where tier_id = v_tier.id and status = 'valid';
      if v_sold + v_qty > v_tier.quantity_cap then
        raise exception 'Only % ticket(s) left for %.', greatest(v_tier.quantity_cap - v_sold, 0), v_tier.name;
      end if;
    end if;

    v_subtotal := v_subtotal + v_tier.price_cents * v_qty;
    if v_has_promo and (cardinality(v_promo.tier_ids) = 0 or v_tier.id = any (v_promo.tier_ids)) then
      v_eligible := v_eligible + v_tier.price_cents * v_qty;
    end if;
  end loop;

  if v_has_promo then
    if v_eligible = 0 then
      raise exception 'That promo code does not apply to the tickets selected.';
    end if;
    v_discount := least(
      case when v_promo.discount_type = 'percent' then floor(v_eligible * v_promo.discount_value / 100.0)::integer
           else v_promo.discount_value end,
      v_eligible
    );
  end if;

  return jsonb_build_object(
    'subtotalCents', v_subtotal,
    'discountCents', v_discount,
    'totalCents', v_subtotal - v_discount
  );
end;
$$;

revoke all on function public.ticketbro_quote(text, jsonb, text) from public;
grant execute on function public.ticketbro_quote(text, jsonb, text) to anon, authenticated;
