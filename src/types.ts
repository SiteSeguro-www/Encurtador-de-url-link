export interface UserProfile {
  uid: string;
  username: string;
  displayName: string;
  bio: string;
  avatarUrl: string;
  theme: string;
}

export interface Link {
  id: string;
  userId: string;
  title: string;
  url: string;
  shortCode: string;
  order: number;
  isActive: boolean;
  clicks: number;
}
