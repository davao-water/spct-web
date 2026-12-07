export interface IAccountResponse {
  id: number;
  empId: string;
  name: string;
  firstName: string;
  middleName: string;
  lastName: string;
  position: string;
  email: string;
  status: number;
  tokenInfo: ITokenInfoResponse;
  useAccountStore: IAccessLevelResponse[];
}

export interface ITokenInfoResponse {
  token: string;
  refreshToken: string;
  expiration: number;
  expiryDate: string;
}

export interface IAccessLevelResponse {
  code: string;
  value: string;
}