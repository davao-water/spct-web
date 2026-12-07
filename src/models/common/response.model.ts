export interface IResponse<TEntity = undefined> {
  status: number;
  message: string;
  title: string;
  error: string[];
  data?: TEntity;
}

export interface IErrorData<TEntity = undefined> extends Error {
  response?: IResponse<IResponse<TEntity>>;
}

export interface IError {
  status: number;
  title: string;
  message: string;
  errors?: Record<string, string[]>;
}