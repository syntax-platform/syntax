// The one thing the website takes from the server's folder: the types of what an admin can ask and be told. Types only,
// so nothing of the server is ever in the website; clean-slate.test.tsx holds it to this one line.
export type * from '../../../server/src/admin/contract'
