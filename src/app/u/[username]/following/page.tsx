import { FollowListPage } from "../FollowListPage";

export default async function Page({ params }: PageProps<"/u/[username]/following">) {
  const { username } = await params;
  return <FollowListPage username={username} which="following" />;
}
