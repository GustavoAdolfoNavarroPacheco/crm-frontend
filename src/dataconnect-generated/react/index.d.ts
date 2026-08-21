import { UpsertAllowedUserData, UpsertAllowedUserVariables, DeleteAllowedUserData, DeleteAllowedUserVariables, GetAllowedUserByEmailData, GetAllowedUserByEmailVariables } from '../';
import { UseDataConnectQueryResult, useDataConnectQueryOptions, UseDataConnectMutationResult, useDataConnectMutationOptions} from '@tanstack-query-firebase/react/data-connect';
import { UseQueryResult, UseMutationResult} from '@tanstack/react-query';
import { DataConnect } from 'firebase/data-connect';
import { FirebaseError } from 'firebase/app';


export function useUpsertAllowedUser(options?: useDataConnectMutationOptions<UpsertAllowedUserData, FirebaseError, UpsertAllowedUserVariables>): UseDataConnectMutationResult<UpsertAllowedUserData, UpsertAllowedUserVariables>;
export function useUpsertAllowedUser(dc: DataConnect, options?: useDataConnectMutationOptions<UpsertAllowedUserData, FirebaseError, UpsertAllowedUserVariables>): UseDataConnectMutationResult<UpsertAllowedUserData, UpsertAllowedUserVariables>;

export function useDeleteAllowedUser(options?: useDataConnectMutationOptions<DeleteAllowedUserData, FirebaseError, DeleteAllowedUserVariables>): UseDataConnectMutationResult<DeleteAllowedUserData, DeleteAllowedUserVariables>;
export function useDeleteAllowedUser(dc: DataConnect, options?: useDataConnectMutationOptions<DeleteAllowedUserData, FirebaseError, DeleteAllowedUserVariables>): UseDataConnectMutationResult<DeleteAllowedUserData, DeleteAllowedUserVariables>;

export function useGetAllowedUserByEmail(vars: GetAllowedUserByEmailVariables, options?: useDataConnectQueryOptions<GetAllowedUserByEmailData>): UseDataConnectQueryResult<GetAllowedUserByEmailData, GetAllowedUserByEmailVariables>;
export function useGetAllowedUserByEmail(dc: DataConnect, vars: GetAllowedUserByEmailVariables, options?: useDataConnectQueryOptions<GetAllowedUserByEmailData>): UseDataConnectQueryResult<GetAllowedUserByEmailData, GetAllowedUserByEmailVariables>;
