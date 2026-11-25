import { FollowListPage } from "../FollowListPage";

export default async function Page({ params }: PageProps<"/u/[username]/followers">) {
  const { username } = await params;
  return <FollowListPage username={username} which="followers" />;
}
