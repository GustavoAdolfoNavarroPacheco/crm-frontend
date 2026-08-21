const { queryRef, executeQuery, validateArgsWithOptions, mutationRef, executeMutation, validateArgs, makeMemoryCacheProvider } = require('firebase/data-connect');

const connectorConfig = {
  connector: 'example',
  service: 'fullservices-crm',
  location: 'us-east4'
};
exports.connectorConfig = connectorConfig;
const dataConnectSettings = {
  cacheSettings: {
    cacheProvider: makeMemoryCacheProvider()
  }
};
exports.dataConnectSettings = dataConnectSettings;

const upsertAllowedUserRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'UpsertAllowedUser', inputVars);
}
upsertAllowedUserRef.operationName = 'UpsertAllowedUser';
exports.upsertAllowedUserRef = upsertAllowedUserRef;

exports.upsertAllowedUser = function upsertAllowedUser(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(upsertAllowedUserRef(dcInstance, inputVars));
}
;

const deleteAllowedUserRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return mutationRef(dcInstance, 'DeleteAllowedUser', inputVars);
}
deleteAllowedUserRef.operationName = 'DeleteAllowedUser';
exports.deleteAllowedUserRef = deleteAllowedUserRef;

exports.deleteAllowedUser = function deleteAllowedUser(dcOrVars, vars) {
  const { dc: dcInstance, vars: inputVars } = validateArgs(connectorConfig, dcOrVars, vars, true);
  return executeMutation(deleteAllowedUserRef(dcInstance, inputVars));
}
;

const getAllowedUserByEmailRef = (dcOrVars, vars) => {
  const { dc: dcInstance, vars: inputVars} = validateArgs(connectorConfig, dcOrVars, vars, true);
  dcInstance._useGeneratedSdk();
  return queryRef(dcInstance, 'GetAllowedUserByEmail', inputVars);
}
getAllowedUserByEmailRef.operationName = 'GetAllowedUserByEmail';
exports.getAllowedUserByEmailRef = getAllowedUserByEmailRef;

exports.getAllowedUserByEmail = function getAllowedUserByEmail(dcOrVars, varsOrOptions, options) {
  
  const { dc: dcInstance, vars: inputVars, options: inputOpts } = validateArgsWithOptions(connectorConfig, dcOrVars, varsOrOptions, options, true, true);
  return executeQuery(getAllowedUserByEmailRef(dcInstance, inputVars), inputOpts && inputOpts.fetchPolicy);
}
;
