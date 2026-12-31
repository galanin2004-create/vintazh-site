"use client";

import Link from "next/link";
import type { Item } from "@/data/items";
import { useItemState, usePayEnabled } from "./AvailabilityProvider";
import { isSold } from "@/lib/sold";
import {
  CTA,
  CTA_HOLD,
  CTA_SECOND,
  CTA_SOLD,
  HOLD_NOTE,
  PAY_NOTE,
  PAY_NOTE_FRAGILE,
  askLink,
  brand,
  contacts,
  formatPrice,
  PRICE_ON_REQUEST,
} from "@/lib/brand";

/*
  Два отдельных блока, а не один: между ними стоит «История вещи».
  Бренд-бук (полоса 10) требует именно такого порядка — название, цена,
  история, и только потом характеристики и кнопки.

  Состояние обоих берётся у CRM: ушедшее не предлагаем бронировать,
  отложенное честно называем отложенным, но связаться не мешаем —
  бронь может сорваться.
*/

export function ItemPrice({ item }: { item: Item }) {
  // Снимок сборки — основа: если CRM не ответит, проданная вещь не должна
  // выглядеть доступной. Живой ответ только уточняет свежие продажи.
  const state = useItemState(item.slug, isSold(item));

  if (state === "sold") {
    return <p className="item__price item__price--sold">{CTA_SOLD}</p>;
  }
  if (item.price) {
    return <p className="item__price">{formatPrice(item.price)}</p>;
  }
  return <p className="item__price item__price--ask">{PRICE_ON_REQUEST}</p>;
}

export function ItemActions({ item }: { item: Item }) {
  const state = useItemState(item.slug, isSold(item));
  const pay = usePayEnabled();
  const ask = askLink(item.title, item.number);
  // Без цены платить нечего — про такую вещь спрашивают в Telegram
  const payable = !pay || Boolean(item.price);

  return (
    <div className="item__actions">
      {state === "sold" && (
        <>
          <span className="btn btn--sold">{CTA_SOLD}</span>
          <a className="btn btn--ghost" href={ask} target="_blank" rel="noreferrer">
            Найти похожую
          </a>
          <p className="item__note">
            Эта вещь нашла владельца и переехала в{" "}
            <Link href="/sold">«Уже куплено»</Link>. Страница остаётся: вещь
            была одна, и пусть её видно.
          </p>
        </>
      )}

      {state === "reserved" && (
        <>
          <span className="btn btn--sold">Отложена за покупателем</span>
          <a className="btn btn--ghost" href={ask} target="_blank" rel="noreferrer">
            Сообщить, если освободится
          </a>
          <p className="item__note">
            Вещь держат за другим человеком до конца брони. Если он не заберёт,
            она вернётся на витрину — напишите, и мы скажем вам первым.
          </p>
        </>
      )}

      {state === "free" && payable && (
        <>
          {/* A full document navigation keeps the optional public SDK out of checkout. */}
          <a className="btn btn--primary" href={`/order/?item=${item.slug}`}>
            {pay ? CTA : CTA_HOLD}
          </a>
          <a className="btn btn--ghost" href={ask} target="_blank" rel="noreferrer">
            {CTA_SECOND}
          </a>
          <p className="item__note">
            {pay ? (
              <>
                {item.fragile ? PAY_NOTE_FRAGILE : PAY_NOTE}. Как только оплата прошла, вещь ваша: заберёте в
                галерее ({brand.city}) или отправим. Смотреть вживую до
                покупки — {contacts.address}, {contacts.hours}.
              </>
            ) : (
              <>
                {HOLD_NOTE}. Бронь бесплатная: вещь снимается с витрины, и никто
                другой её не заберёт. Смотреть в галерее — {brand.city},{" "}
                {contacts.address}, {contacts.hours}.
              </>
            )}
          </p>
        </>
      )}

      {state === "free" && !payable && (
        <>
          <a className="btn btn--primary" href={ask} target="_blank" rel="noreferrer">
            Узнать цену в Telegram
          </a>
          <p className="item__note">
            Цена этой вещи ещё уточняется. Напишите — назовём и, если
            захотите, отложим её за вами.
          </p>
        </>
      )}
    </div>
  );
}
