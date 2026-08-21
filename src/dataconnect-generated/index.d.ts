import { ConnectorConfig, DataConnect, QueryRef, QueryPromise, ExecuteQueryOptions, MutationRef, MutationPromise, DataConnectSettings } from 'firebase/data-connect';

export const connectorConfig: ConnectorConfig;
export const dataConnectSettings: DataConnectSettings;

export type TimestampString = string;
export type UUIDString = string;
export type Int64String = string;
export type DateString = string;




export interface AllowedUser_Key {
  id: string;
  __typename?: 'AllowedUser_Key';
}

export interface DeleteAllowedUserData {
  allowedUser_delete?: AllowedUser_Key | null;
}

export interface DeleteAllowedUserVariables {
  id: string;
}

export interface GetAllowedUserByEmailData {
  allowedUser?: {
    id: string;
    email: string;
    role?: string | null;
    isCotizador: boolean;
    createdAt?: TimestampString | null;
  } & AllowedUser_Key;
}

export interface GetAllowedUserByEmailVariables {
  email: string;
}

export interface UpsertAllowedUserData {
  allowedUser_upsert: AllowedUser_Key;
}

export interface UpsertAllowedUserVariables {
  id: string;
  email: string;
  role?: string | null;
  isCotizador: boolean;
}

interface UpsertAllowedUserRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpsertAllowedUserVariables): MutationRef<UpsertAllowedUserData, UpsertAllowedUserVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: UpsertAllowedUserVariables): MutationRef<UpsertAllowedUserData, UpsertAllowedUserVariables>;
  operationName: string;
}
export const upsertAllowedUserRef: UpsertAllowedUserRef;

export function upsertAllowedUser(vars: UpsertAllowedUserVariables): MutationPromise<UpsertAllowedUserData, UpsertAllowedUserVariables>;
export function upsertAllowedUser(dc: DataConnect, vars: UpsertAllowedUserVariables): MutationPromise<UpsertAllowedUserData, UpsertAllowedUserVariables>;

interface DeleteAllowedUserRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: DeleteAllowedUserVariables): MutationRef<DeleteAllowedUserData, DeleteAllowedUserVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: DeleteAllowedUserVariables): MutationRef<DeleteAllowedUserData, DeleteAllowedUserVariables>;
  operationName: string;
}
export const deleteAllowedUserRef: DeleteAllowedUserRef;

export function deleteAllowedUser(vars: DeleteAllowedUserVariables): MutationPromise<DeleteAllowedUserData, DeleteAllowedUserVariables>;
export function deleteAllowedUser(dc: DataConnect, vars: DeleteAllowedUserVariables): MutationPromise<DeleteAllowedUserData, DeleteAllowedUserVariables>;

interface GetAllowedUserByEmailRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetAllowedUserByEmailVariables): QueryRef<GetAllowedUserByEmailData, GetAllowedUserByEmailVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: GetAllowedUserByEmailVariables): QueryRef<GetAllowedUserByEmailData, GetAllowedUserByEmailVariables>;
  operationName: string;
}
export const getAllowedUserByEmailRef: GetAllowedUserByEmailRef;

export function getAllowedUserByEmail(vars: GetAllowedUserByEmailVariables, options?: ExecuteQueryOptions): QueryPromise<GetAllowedUserByEmailData, GetAllowedUserByEmailVariables>;
export function getAllowedUserByEmail(dc: DataConnect, vars: GetAllowedUserByEmailVariables, options?: ExecuteQueryOptions): QueryPromise<GetAllowedUserByEmailData, GetAllowedUserByEmailVariables>;

