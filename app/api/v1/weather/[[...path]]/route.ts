import app from "@/server/app";

export const dynamic = "force-dynamic";

const handle = (request: Request) => app.fetch(request);

export { handle as GET, handle as POST, handle as PUT, handle as PATCH, handle as DELETE, handle as OPTIONS };
