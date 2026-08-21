# Generated TypeScript README
This README will guide you through the process of using the generated JavaScript SDK package for the connector `example`. It will also provide examples on how to use your generated SDK to call your Data Connect queries and mutations.

**If you're looking for the `React README`, you can find it at [`dataconnect-generated/react/README.md`](./react/README.md)**

***NOTE:** This README is generated alongside the generated SDK. If you make changes to this file, they will be overwritten when the SDK is regenerated.*

# Table of Contents
- [**Overview**](#generated-javascript-readme)
- [**Accessing the connector**](#accessing-the-connector)
  - [*Connecting to the local Emulator*](#connecting-to-the-local-emulator)
- [**Queries**](#queries)
  - [*GetAllowedUserByEmail*](#getalloweduserbyemail)
- [**Mutations**](#mutations)
  - [*UpsertAllowedUser*](#upsertalloweduser)
  - [*DeleteAllowedUser*](#deletealloweduser)

# Accessing the connector
A connector is a collection of Queries and Mutations. One SDK is generated for each connector - this SDK is generated for the connector `example`. You can find more information about connectors in the [Data Connect documentation](https://firebase.google.com/docs/data-connect#how-does).

You can use this generated SDK by importing from the package `@dataconnect/generated` as shown below. Both CommonJS and ESM imports are supported.

You can also follow the instructions from the [Data Connect documentation](https://firebase.google.com/docs/data-connect/web-sdk#set-client).

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig } from '@dataconnect/generated';

const dataConnect = getDataConnect(connectorConfig);
```

## Connecting to the local Emulator
By default, the connector will connect to the production service.

To connect to the emulator, you can use the following code.
You can also follow the emulator instructions from the [Data Connect documentation](https://firebase.google.com/docs/data-connect/web-sdk#instrument-clients).

```typescript
import { connectDataConnectEmulator, getDataConnect } from 'firebase/data-connect';
import { connectorConfig } from '@dataconnect/generated';

const dataConnect = getDataConnect(connectorConfig);
connectDataConnectEmulator(dataConnect, 'localhost', 9399);
```

After it's initialized, you can call your Data Connect [queries](#queries) and [mutations](#mutations) from your generated SDK.

# Queries

There are two ways to execute a Data Connect Query using the generated Web SDK:
- Using a Query Reference function, which returns a `QueryRef`
  - The `QueryRef` can be used as an argument to `executeQuery()`, which will execute the Query and return a `QueryPromise`
- Using an action shortcut function, which returns a `QueryPromise`
  - Calling the action shortcut function will execute the Query and return a `QueryPromise`

The following is true for both the action shortcut function and the `QueryRef` function:
- The `QueryPromise` returned will resolve to the result of the Query once it has finished executing
- If the Query accepts arguments, both the action shortcut function and the `QueryRef` function accept a single argument: an object that contains all the required variables (and the optional variables) for the Query
- Both functions can be called with or without passing in a `DataConnect` instance as an argument. If no `DataConnect` argument is passed in, then the generated SDK will call `getDataConnect(connectorConfig)` behind the scenes for you.

Below are examples of how to use the `example` connector's generated functions to execute each query. You can also follow the examples from the [Data Connect documentation](https://firebase.google.com/docs/data-connect/web-sdk#using-queries).

## GetAllowedUserByEmail
You can execute the `GetAllowedUserByEmail` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
getAllowedUserByEmail(vars: GetAllowedUserByEmailVariables, options?: ExecuteQueryOptions): QueryPromise<GetAllowedUserByEmailData, GetAllowedUserByEmailVariables>;

interface GetAllowedUserByEmailRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetAllowedUserByEmailVariables): QueryRef<GetAllowedUserByEmailData, GetAllowedUserByEmailVariables>;
}
export const getAllowedUserByEmailRef: GetAllowedUserByEmailRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getAllowedUserByEmail(dc: DataConnect, vars: GetAllowedUserByEmailVariables, options?: ExecuteQueryOptions): QueryPromise<GetAllowedUserByEmailData, GetAllowedUserByEmailVariables>;

interface GetAllowedUserByEmailRef {
  ...
  (dc: DataConnect, vars: GetAllowedUserByEmailVariables): QueryRef<GetAllowedUserByEmailData, GetAllowedUserByEmailVariables>;
}
export const getAllowedUserByEmailRef: GetAllowedUserByEmailRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getAllowedUserByEmailRef:
```typescript
const name = getAllowedUserByEmailRef.operationName;
console.log(name);
```

### Variables
The `GetAllowedUserByEmail` query requires an argument of type `GetAllowedUserByEmailVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetAllowedUserByEmailVariables {
  email: string;
}
```
### Return Type
Recall that executing the `GetAllowedUserByEmail` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetAllowedUserByEmailData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetAllowedUserByEmailData {
  allowedUser?: {
    id: string;
    email: string;
    role?: string | null;
    isCotizador: boolean;
    createdAt?: TimestampString | null;
  } & AllowedUser_Key;
}
```
### Using `GetAllowedUserByEmail`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getAllowedUserByEmail, GetAllowedUserByEmailVariables } from '@dataconnect/generated';

// The `GetAllowedUserByEmail` query requires an argument of type `GetAllowedUserByEmailVariables`:
const getAllowedUserByEmailVars: GetAllowedUserByEmailVariables = {
  email: ..., 
};

// Call the `getAllowedUserByEmail()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getAllowedUserByEmail(getAllowedUserByEmailVars);
// Variables can be defined inline as well.
const { data } = await getAllowedUserByEmail({ email: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getAllowedUserByEmail(dataConnect, getAllowedUserByEmailVars);

console.log(data.allowedUser);

// Or, you can use the `Promise` API.
getAllowedUserByEmail(getAllowedUserByEmailVars).then((response) => {
  const data = response.data;
  console.log(data.allowedUser);
});
```

### Using `GetAllowedUserByEmail`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getAllowedUserByEmailRef, GetAllowedUserByEmailVariables } from '@dataconnect/generated';

// The `GetAllowedUserByEmail` query requires an argument of type `GetAllowedUserByEmailVariables`:
const getAllowedUserByEmailVars: GetAllowedUserByEmailVariables = {
  email: ..., 
};

// Call the `getAllowedUserByEmailRef()` function to get a reference to the query.
const ref = getAllowedUserByEmailRef(getAllowedUserByEmailVars);
// Variables can be defined inline as well.
const ref = getAllowedUserByEmailRef({ email: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getAllowedUserByEmailRef(dataConnect, getAllowedUserByEmailVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.allowedUser);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.allowedUser);
});
```

# Mutations

There are two ways to execute a Data Connect Mutation using the generated Web SDK:
- Using a Mutation Reference function, which returns a `MutationRef`
  - The `MutationRef` can be used as an argument to `executeMutation()`, which will execute the Mutation and return a `MutationPromise`
- Using an action shortcut function, which returns a `MutationPromise`
  - Calling the action shortcut function will execute the Mutation and return a `MutationPromise`

The following is true for both the action shortcut function and the `MutationRef` function:
- The `MutationPromise` returned will resolve to the result of the Mutation once it has finished executing
- If the Mutation accepts arguments, both the action shortcut function and the `MutationRef` function accept a single argument: an object that contains all the required variables (and the optional variables) for the Mutation
- Both functions can be called with or without passing in a `DataConnect` instance as an argument. If no `DataConnect` argument is passed in, then the generated SDK will call `getDataConnect(connectorConfig)` behind the scenes for you.

Below are examples of how to use the `example` connector's generated functions to execute each mutation. You can also follow the examples from the [Data Connect documentation](https://firebase.google.com/docs/data-connect/web-sdk#using-mutations).

## UpsertAllowedUser
You can execute the `UpsertAllowedUser` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
upsertAllowedUser(vars: UpsertAllowedUserVariables): MutationPromise<UpsertAllowedUserData, UpsertAllowedUserVariables>;

interface UpsertAllowedUserRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpsertAllowedUserVariables): MutationRef<UpsertAllowedUserData, UpsertAllowedUserVariables>;
}
export const upsertAllowedUserRef: UpsertAllowedUserRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
upsertAllowedUser(dc: DataConnect, vars: UpsertAllowedUserVariables): MutationPromise<UpsertAllowedUserData, UpsertAllowedUserVariables>;

interface UpsertAllowedUserRef {
  ...
  (dc: DataConnect, vars: UpsertAllowedUserVariables): MutationRef<UpsertAllowedUserData, UpsertAllowedUserVariables>;
}
export const upsertAllowedUserRef: UpsertAllowedUserRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the upsertAllowedUserRef:
```typescript
const name = upsertAllowedUserRef.operationName;
console.log(name);
```

### Variables
The `UpsertAllowedUser` mutation requires an argument of type `UpsertAllowedUserVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface UpsertAllowedUserVariables {
  id: string;
  email: string;
  role?: string | null;
  isCotizador: boolean;
}
```
### Return Type
Recall that executing the `UpsertAllowedUser` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `UpsertAllowedUserData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface UpsertAllowedUserData {
  allowedUser_upsert: AllowedUser_Key;
}
```
### Using `UpsertAllowedUser`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, upsertAllowedUser, UpsertAllowedUserVariables } from '@dataconnect/generated';

// The `UpsertAllowedUser` mutation requires an argument of type `UpsertAllowedUserVariables`:
const upsertAllowedUserVars: UpsertAllowedUserVariables = {
  id: ..., 
  email: ..., 
  role: ..., // optional
  isCotizador: ..., 
};

// Call the `upsertAllowedUser()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await upsertAllowedUser(upsertAllowedUserVars);
// Variables can be defined inline as well.
const { data } = await upsertAllowedUser({ id: ..., email: ..., role: ..., isCotizador: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await upsertAllowedUser(dataConnect, upsertAllowedUserVars);

console.log(data.allowedUser_upsert);

// Or, you can use the `Promise` API.
upsertAllowedUser(upsertAllowedUserVars).then((response) => {
  const data = response.data;
  console.log(data.allowedUser_upsert);
});
```

### Using `UpsertAllowedUser`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, upsertAllowedUserRef, UpsertAllowedUserVariables } from '@dataconnect/generated';

// The `UpsertAllowedUser` mutation requires an argument of type `UpsertAllowedUserVariables`:
const upsertAllowedUserVars: UpsertAllowedUserVariables = {
  id: ..., 
  email: ..., 
  role: ..., // optional
  isCotizador: ..., 
};

// Call the `upsertAllowedUserRef()` function to get a reference to the mutation.
const ref = upsertAllowedUserRef(upsertAllowedUserVars);
// Variables can be defined inline as well.
const ref = upsertAllowedUserRef({ id: ..., email: ..., role: ..., isCotizador: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = upsertAllowedUserRef(dataConnect, upsertAllowedUserVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.allowedUser_upsert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.allowedUser_upsert);
});
```

## DeleteAllowedUser
You can execute the `DeleteAllowedUser` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
deleteAllowedUser(vars: DeleteAllowedUserVariables): MutationPromise<DeleteAllowedUserData, DeleteAllowedUserVariables>;

interface DeleteAllowedUserRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: DeleteAllowedUserVariables): MutationRef<DeleteAllowedUserData, DeleteAllowedUserVariables>;
}
export const deleteAllowedUserRef: DeleteAllowedUserRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
deleteAllowedUser(dc: DataConnect, vars: DeleteAllowedUserVariables): MutationPromise<DeleteAllowedUserData, DeleteAllowedUserVariables>;

interface DeleteAllowedUserRef {
  ...
  (dc: DataConnect, vars: DeleteAllowedUserVariables): MutationRef<DeleteAllowedUserData, DeleteAllowedUserVariables>;
}
export const deleteAllowedUserRef: DeleteAllowedUserRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the deleteAllowedUserRef:
```typescript
const name = deleteAllowedUserRef.operationName;
console.log(name);
```

### Variables
The `DeleteAllowedUser` mutation requires an argument of type `DeleteAllowedUserVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface DeleteAllowedUserVariables {
  id: string;
}
```
### Return Type
Recall that executing the `DeleteAllowedUser` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `DeleteAllowedUserData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface DeleteAllowedUserData {
  allowedUser_delete?: AllowedUser_Key | null;
}
```
### Using `DeleteAllowedUser`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, deleteAllowedUser, DeleteAllowedUserVariables } from '@dataconnect/generated';

// The `DeleteAllowedUser` mutation requires an argument of type `DeleteAllowedUserVariables`:
const deleteAllowedUserVars: DeleteAllowedUserVariables = {
  id: ..., 
};

// Call the `deleteAllowedUser()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await deleteAllowedUser(deleteAllowedUserVars);
// Variables can be defined inline as well.
const { data } = await deleteAllowedUser({ id: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await deleteAllowedUser(dataConnect, deleteAllowedUserVars);

console.log(data.allowedUser_delete);

// Or, you can use the `Promise` API.
deleteAllowedUser(deleteAllowedUserVars).then((response) => {
  const data = response.data;
  console.log(data.allowedUser_delete);
});
```

### Using `DeleteAllowedUser`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, deleteAllowedUserRef, DeleteAllowedUserVariables } from '@dataconnect/generated';

// The `DeleteAllowedUser` mutation requires an argument of type `DeleteAllowedUserVariables`:
const deleteAllowedUserVars: DeleteAllowedUserVariables = {
  id: ..., 
};

// Call the `deleteAllowedUserRef()` function to get a reference to the mutation.
const ref = deleteAllowedUserRef(deleteAllowedUserVars);
// Variables can be defined inline as well.
const ref = deleteAllowedUserRef({ id: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = deleteAllowedUserRef(dataConnect, deleteAllowedUserVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.allowedUser_delete);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.allowedUser_delete);
});
```

