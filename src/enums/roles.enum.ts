export const UserRoleEnum = {
  Admin: "Admin",
};

export type UserRoleEnum = (typeof UserRoleEnum)[keyof typeof UserRoleEnum];