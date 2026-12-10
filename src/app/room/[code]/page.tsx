import { Suspense } from "react";
import { RoomView } from "@/components/room/RoomView";
import { normalizeRoomCode } from "@/lib/rooms/types";

async function RoomFromParams({ params }: { params: PageProps<"/room/[code]">["params"] }) {
  const { code } = await params;
  return <RoomView code={normalizeRoomCode(code)} />;
}

export default function RoomPage({ params }: PageProps<"/room/[code]">) {
  // The room code comes from the URL at request time, so it must stream inside Suspense.
  return (
    <Suspense fallback={<p className="mt-10 animate-pulse text-center text-muted">Loading room…</p>}>
      <RoomFromParams params={params} />
    </Suspense>
  );
}
