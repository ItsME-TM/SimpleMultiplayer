"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import type { MafiaEvent, MafiaMove, MafiaPrivateView, MafiaRole, MafiaState, MafiaVote } from "@/lib/games/mafia";
import { SEAT_TEXT_CLASS } from "@/lib/games/seatStyles";
import type { Seat } from "@/lib/games/types";
import { PRESS_CLASS, seatName } from "./boardHelpers";
import type { GameBoardProps } from "./gameBoardProps";

const ROLE_INFO: Record<MafiaRole, { icon: string; name: string; plural: string; blurb: string; nightAsk: string }> = {
  mafia: {
    icon: "🕴️",
    name: "Mafia",
    plural: "Mafia",
    blurb: "Pick someone to take out each night. Blend in by day. Win when you match the town in number.",
    nightAsk: "Who should the Mafia take out tonight?",
  },
  detective: {
    icon: "🕵️",
    name: "Detective",
    plural: "Detectives",
    blurb: "Each night, check one player to learn if they're Mafia. Help the town find them.",
    nightAsk: "Who do you want to investigate?",
  },
  doctor: {
    icon: "🩺",
    name: "Doctor",
    plural: "Doctors",
    blurb: "Each night, protect one player (yourself too). If the Mafia pick them, they survive.",
    nightAsk: "Who do you want to protect tonight?",
  },
  villager: {
    icon: "🧑‍🌾",
    name: "Villager",
    plural: "Villagers",
    blurb: "No night power: your voice and your vote are your weapons. Find the Mafia.",
    nightAsk: "Pick who you suspect. (It does nothing, but it keeps everyone's roles hidden.)",
  },
};

function eventText(event: MafiaEvent, name: (seat: Seat) => string): string {
  switch (event.kind) {
    case "killed":
      return `🌙 Night ${event.round}: ${name(event.seat)} was taken out. They were ${ROLE_INFO[event.role].icon} ${ROLE_INFO[event.role].name}.`;
    case "quiet-night":
      return `🌙 Night ${event.round}: nobody died. The Doctor saved the Mafia's target! 🩺`;
    case "voted-out":
      return `☀️ Day ${event.round}: the town voted out ${name(event.seat)}. They were ${ROLE_INFO[event.role].icon} ${ROLE_INFO[event.role].name}.`;
    case "no-vote-out":
      return `☀️ Day ${event.round}: no majority, so nobody was voted out.`;
  }
}

function voteSummary(votes: MafiaVote[], name: (seat: Seat) => string): string {
  const tally = new Map<string, number>();
  votes.forEach((vote) => {
    if (vote === null) {
      return;
    }
    const key = vote === "skip" ? "skip" : name(vote);
    tally.set(key, (tally.get(key) ?? 0) + 1);
  });
  return [...tally.entries()].map(([who, count]) => `${who} ×${count}`).join(", ");
}

export function MafiaBoard({ room, mySeat, isSending, privateView, onMove }: GameBoardProps<MafiaState>) {
  const { phase, round, alive, hasActed, revealedRoles, cast, events, finalRoles } = room.state;
  const view = privateView as MafiaPrivateView | null;
  const role = view?.role ?? null;
  const isPlaying = room.status === "playing";
  const amAlive = mySeat !== null && alive[mySeat];
  const canPick = isPlaying && amAlive && !hasActed[mySeat] && !isSending && role !== null;
  const [selection, setSelection] = useState<{ key: string; target: Seat } | null>(null);
  const phaseKey = `${phase}-${round}`;
  const selected = selection?.key === phaseKey ? selection.target : null;
  const name = (seat: Seat) => seatName(room, mySeat, seat);
  const partners = view?.partners ?? [];
  const waitingCount = hasActed.filter((acted, seat) => !acted && alive[seat]).length;

  function isSelectable(seat: Seat): boolean {
    if (!canPick || !alive[seat]) {
      return false;
    }
    if (phase === "day") {
      return seat !== mySeat;
    }
    if (role === "mafia") {
      return !partners.includes(seat) && seat !== mySeat;
    }
    if (role === "doctor") {
      return true;
    }
    return seat !== mySeat;
  }

  function lockIn(target: Seat | null) {
    const move: MafiaMove = { action: "pick", target };
    setSelection(null);
    onMove(move);
  }

  const ask = phase === "night" ? (role ? ROLE_INFO[role].nightAsk : "") : "Talk it over, then vote someone out (or skip).";
  const castLine = (Object.keys(cast) as MafiaRole[])
    .filter((key) => cast[key] > 0)
    .map((key) => `${cast[key]} ${cast[key] === 1 ? ROLE_INFO[key].name : ROLE_INFO[key].plural}`)
    .join(" · ");

  return (
    <div className="flex flex-col items-center gap-4">
      {/* Phase banner */}
      <div
        key={phaseKey}
        className={
          "animate-pop-in w-full max-w-xl rounded-2xl px-4 py-3 text-center " +
          (phase === "night" ? "bg-indigo-950/80 text-indigo-100" : "bg-amber-200/90 text-amber-950")
        }
      >
        <div className="text-2xl font-extrabold">{phase === "night" ? `🌙 Night ${round}` : `☀️ Day ${round}`}</div>
        <div className="text-xs opacity-80">In this game: {castLine}</div>
      </div>

      {/* Your secret role */}
      {role && (
        <div className="w-full max-w-xl rounded-2xl border-2 border-accent/50 bg-surface-raised p-3">
          <div className="flex items-center gap-3">
            <span className="text-4xl">{ROLE_INFO[role].icon}</span>
            <div>
              <div className="text-xs text-muted uppercase">Your secret role</div>
              <div className="text-lg font-bold">{ROLE_INFO[role].name}</div>
            </div>
          </div>
          <p className="mt-1 text-sm text-muted">{ROLE_INFO[role].blurb}</p>
          {partners.length > 0 && (
            <p className="mt-1 text-sm">
              Your partner{partners.length > 1 ? "s" : ""}:{" "}
              {partners.map((seat) => (
                <span key={seat} className={`font-semibold ${SEAT_TEXT_CLASS[seat]}`}>
                  {name(seat)}
                  {alive[seat] ? "" : " (out)"}{" "}
                </span>
              ))}
              {phase === "night" &&
                view?.partnerPicks.map((pick) =>
                  pick.target !== undefined && pick.target !== null ? (
                    <span key={pick.seat} className="text-muted">
                      · {name(pick.seat)} picked {name(pick.target)}
                    </span>
                  ) : null,
                )}
            </p>
          )}
          {role === "detective" && (view?.investigations.length ?? 0) > 0 && (
            <ul className="mt-1 text-sm">
              {view?.investigations.map((finding) => (
                <li key={`${finding.round}-${finding.seat}`}>
                  Night {finding.round}: {name(finding.seat)} is{" "}
                  {finding.isMafia ? <b className="text-danger">Mafia 🕴️</b> : <b className="text-success">not Mafia</b>}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* What to do now */}
      {isPlaying && mySeat !== null && (
        <p className="text-center text-sm font-semibold">
          {!amAlive
            ? "You're out. Watch quietly and don't give anything away! 👻"
            : hasActed[mySeat]
              ? `Locked in. Waiting for ${waitingCount} more…`
              : ask}
        </p>
      )}

      {/* Players */}
      <div className="grid w-full max-w-xl grid-cols-2 gap-2 sm:grid-cols-4">
        {alive.map((isAlive, seat) => {
          const shownRole = revealedRoles[seat] ?? finalRoles?.[seat] ?? null;
          const isPartner = partners.includes(seat);
          const isMine = seat === mySeat;
          const canSelect = isSelectable(seat);
          const isSelected = selected === seat;
          return (
            <button
              key={seat}
              type="button"
              disabled={!canSelect}
              onClick={() => setSelection({ key: phaseKey, target: seat })}
              className={
                "relative flex flex-col items-center gap-0.5 rounded-xl border-2 px-2 py-2 text-center transition " +
                (isSelected ? "border-warning bg-warning/15 " : "border-line bg-surface-raised ") +
                (!isAlive ? "opacity-50 grayscale " : "") +
                (canSelect ? `cursor-pointer hover:border-accent ${PRESS_CLASS}` : "cursor-default")
              }
            >
              <span className="text-2xl">{!isAlive ? "💀" : shownRole ? ROLE_INFO[shownRole].icon : isPartner ? "🕴️" : "🙂"}</span>
              <span className={`max-w-full truncate text-sm font-semibold ${SEAT_TEXT_CLASS[seat]}`}>
                {name(seat)}
                {isMine && role && !shownRole ? ` (${ROLE_INFO[role].name})` : ""}
              </span>
              <span className="text-[11px] text-muted">
                {shownRole ? ROLE_INFO[shownRole].name : !isAlive ? "Out" : isPartner ? "Mafia partner" : ""}
                {isPlaying && isAlive && hasActed[seat] ? " ✓" : ""}
              </span>
            </button>
          );
        })}
      </div>

      {canPick && (
        <div className="flex flex-wrap justify-center gap-2">
          <Button disabled={selected === null} onClick={() => lockIn(selected)}>
            {selected === null ? "Tap a player" : `Lock in ${name(selected)}`}
          </Button>
          {phase === "day" && (
            <Button variant="secondary" onClick={() => lockIn(null)}>
              Skip vote
            </Button>
          )}
        </div>
      )}

      {/* Story so far */}
      {events.length > 0 && (
        <div className="w-full max-w-xl rounded-xl border border-line p-3 text-sm">
          <p className="mb-1 text-xs font-semibold text-muted uppercase">What happened</p>
          <ul className="flex flex-col gap-1">
            {[...events].reverse().map((event, index) => (
              <li key={events.length - index} className={index === 0 ? "animate-pop-in font-semibold" : "text-muted"}>
                {eventText(event, name)}
                {(event.kind === "voted-out" || event.kind === "no-vote-out") && (
                  <span className="block text-xs font-normal text-muted">Votes: {voteSummary(event.votes, name) || "none"}</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
