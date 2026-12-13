/* eslint-disable @next/next/no-img-element -- static export, no image optimiser */
"use client";

import { useEffect } from "react";
import RichText, { Glyph } from "../RichText";
import { asset } from "@/lib/assets";
import { RESOURCES } from "@/game/golden";
import { WAR_MACHINES, tradeOf, type Visit, type WarMachine } from "@/game/market";

const RES_NAME = { gold: "gold", building: "building materials", valuable: "valuables" } as const;

/** A War Machine card, with its price for this visit under it. */
export function WarMachineCard({ machine, price }: { machine: WarMachine; price: number }) {
  return (
    <figure className="wmCard">
      <div className="wmFace">
        <img src={asset(`/war-machines/${machine.id}.jpg`)} alt="" />
        <figcaption>
          <b>{machine.name}</b>
          <span className="wmType">
            <Glyph name="permanent" /> War Machine
          </span>
          <span className="wmEffect">
            <RichText text={machine.effect} />
          </span>
        </figcaption>
      </div>
      <p className="wmPrice" aria-label={`${price} gold`}>
        {price} <Glyph name="gold" />
      </p>
    </figure>
  );
}

function Machines({ visit }: { visit: Visit }) {
  return (
    <div className="wmGrid">
      {WAR_MACHINES.map((m) => (
        <WarMachineCard key={m.id} machine={m} price={visit === "trade" ? m.post : m.factory} />
      ))}
    </div>
  );
}

/** The rulebook's Trade Table: what you give, down the side; what you get, across. */
function TradeTable() {
  return (
    <div className="tradeTable" role="table" aria-label="Trade Table">
      <div role="row" className="tradeRow">
        <span role="columnheader" className="tradeCorner">
          Give ↓ · Get →
        </span>
        {RESOURCES.map((r) => (
          <span key={r} role="columnheader" className="tradeHead" title={RES_NAME[r]}>
            <Glyph name={r} />
          </span>
        ))}
      </div>
      {RESOURCES.map((sell) => (
        <div key={sell} role="row" className="tradeRow">
          <span role="rowheader" className="tradeHead" title={RES_NAME[sell]}>
            <Glyph name={sell} />
          </span>
          {RESOURCES.map((buy) => {
            const t = tradeOf(sell, buy);
            return (
              <span key={buy} role="cell" className={`tradeCell${t ? "" : " none"}`}>
                {t ? (
                  <>
                    {t.give} <Glyph name={sell} /> <span className="tradeArrow">→</span> {t.get} <Glyph name={buy} />
                  </>
                ) : (
                  "–"
                )}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/**
 * What a Trading Post or a War Machine Factory offers. `others`: the other
 * players, by seat, for the sending picture (none on the rules page).
 */
export function MarketBody({ visit, others = [] }: { visit: Visit; others?: { seat: number; name: string }[] }) {
  if (visit === "warMachine") {
    return (
      <>
        <p className="marketLead">
          Buy <b>1</b> War Machine at its lower price. Nothing else is for sale here.
        </p>
        <Machines visit={visit} />
        <p className="helpNote">
          <RichText text="A War Machine is a Permanent :permanent: card: it counts towards your Permanent card limit." />
        </p>
      </>
    );
  }
  return (
    <>
      <p className="marketLead">For the rest of your turn, do any of these, as often as you like.</p>
      <section>
        <h3>Trade with the bank</h3>
        <TradeTable />
      </section>
      <section className="marketPair">
        <div>
          <h3>Send resources</h3>
          <div className="marketArt" aria-hidden="true">
            <span className="marketCoins">
              {RESOURCES.map((r) => (
                <Glyph key={r} name={r} />
              ))}
            </span>
            <span className="marketArrow">➜</span>
            <span className="marketPlayers">
              {others.length > 0 ? (
                others.map((p) => <span key={p.seat} className="playerDot" data-seat={p.seat} />)
              ) : (
                <>
                  <span className="playerDot" data-seat={1} />
                  <span className="playerDot" data-seat={2} />
                  <span className="playerDot" data-seat={3} />
                </>
              )}
            </span>
          </div>
          <p>
            Give any resources to {others.length > 0 ? others.map((p) => p.name).join(", ") : "other players"}.
          </p>
        </div>
        <div>
          <h3>Sell cards</h3>
          <div className="marketArt" aria-hidden="true">
            <span className="marketHand">
              <span className="miniCard" />
              <span className="miniCard" />
              <span className="miniCard" />
            </span>
            <span className="marketArrow">➜</span>
            <span className="marketCoins">
              1 <Glyph name="gold" /> <small>each</small>
            </span>
          </div>
          <p>
            <RichText text="Sell cards from your hand for 1 :gold: each. Sold cards are removed from the game." />
          </p>
        </div>
      </section>
      <section>
        <h3>Buy a War Machine</h3>
        <p>At its higher price, the Trading Post price:</p>
        <Machines visit={visit} />
      </section>
    </>
  );
}

export const VISIT_NAME: Record<Visit, string> = { trade: "Trading Post", warMachine: "War Machine Factory" };

/** The dialog after a reward that sends the player to a Trading Post or a War Machine Factory. */
export function MarketDialog({
  visit,
  player,
  others,
  onClose,
}: {
  visit: Visit;
  player: string;
  others: { seat: number; name: string }[];
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="focusBackdrop" onClick={onClose}>
      <div
        className="focus helpDialog marketDialog"
        role="dialog"
        aria-modal="true"
        aria-label={`${player} visits a ${VISIT_NAME[visit]}`}
        onClick={(e) => e.stopPropagation()}
      >
        <p className="eyebrow">
          {player} visits a {VISIT_NAME[visit]}
        </p>
        <h2 className="offerTitle">
          {visit === "trade" && <Glyph name="trade" />} {VISIT_NAME[visit]}
        </h2>
        <MarketBody visit={visit} others={others} />
        <button className="btnResolve" onClick={onClose} autoFocus>
          Done
        </button>
      </div>
    </div>
  );
}
