# Dokploy MCP Server - Tools Documentation

> Auto-generated from src/generated/openapi.json. Run `bun run generate` to update.

- **Total Tools**: 718
- **Categories**: 65

Tools that need a whole env text (`*-saveEnvironment`, `settings-writeTraefikEnv`) are not exposed. Variables are managed with `env-keys` and `env-apply`, which never return values.

## Categories

- [admin](#admin) (2 tools)
- [ai](#ai) (14 tools)
- [application](#application) (37 tools)
- [auditLog](#auditLog) (3 tools)
- [azureDevops](#azureDevops) (7 tools)
- [backup](#backup) (13 tools)
- [bitbucket](#bitbucket) (7 tools)
- [certificates](#certificates) (5 tools)
- [cluster](#cluster) (4 tools)
- [compose](#compose) (33 tools)
- [customRole](#customRole) (6 tools)
- [deployment](#deployment) (10 tools)
- [destination](#destination) (8 tools)
- [dnsProvider](#dnsProvider) (11 tools)
- [docker](#docker) (18 tools)
- [dockerDiskUsage](#dockerDiskUsage) (3 tools)
- [dockerImage](#dockerImage) (3 tools)
- [dockerVolume](#dockerVolume) (8 tools)
- [domain](#domain) (11 tools)
- [domainOverview](#domainOverview) (5 tools)
- [env](#env) (2 tools)
- [environment](#environment) (8 tools)
- [forwardAuth](#forwardAuth) (12 tools)
- [gitea](#gitea) (8 tools)
- [github](#github) (7 tools)
- [gitlab](#gitlab) (7 tools)
- [gitProvider](#gitProvider) (6 tools)
- [libsql](#libsql) (13 tools)
- [licenseKey](#licenseKey) (6 tools)
- [mariadb](#mariadb) (15 tools)
- [mcp](#mcp) (3 tools)
- [mongo](#mongo) (15 tools)
- [mounts](#mounts) (7 tools)
- [mysql](#mysql) (15 tools)
- [network](#network) (9 tools)
- [notification](#notification) (40 tools)
- [organization](#organization) (12 tools)
- [overview](#overview) (4 tools)
- [patch](#patch) (12 tools)
- [port](#port) (4 tools)
- [postgres](#postgres) (15 tools)
- [previewDeployment](#previewDeployment) (6 tools)
- [project](#project) (13 tools)
- [redirects](#redirects) (4 tools)
- [redis](#redis) (15 tools)
- [registry](#registry) (7 tools)
- [resourceLimitProfile](#resourceLimitProfile) (8 tools)
- [rollback](#rollback) (2 tools)
- [sandbox](#sandbox) (11 tools)
- [schedule](#schedule) (6 tools)
- [scim](#scim) (4 tools)
- [security](#security) (4 tools)
- [server](#server) (31 tools)
- [serverSecurity](#serverSecurity) (12 tools)
- [settings](#settings) (71 tools)
- [sshKey](#sshKey) (7 tools)
- [sso](#sso) (11 tools)
- [stripe](#stripe) (10 tools)
- [swarm](#swarm) (4 tools)
- [tag](#tag) (8 tools)
- [telemetryProvider](#telemetryProvider) (11 tools)
- [user](#user) (28 tools)
- [vaultProvider](#vaultProvider) (7 tools)
- [volumeBackups](#volumeBackups) (6 tools)
- [whitelabeling](#whitelabeling) (4 tools)

## admin

| Tool | Method | Parameters |
|------|--------|------------|
| `admin-setupMonitoring` | POST | `agentConfig`? |
| `admin-getAgentSettings` | GET | None |

## ai

| Tool | Method | Parameters |
|------|--------|------------|
| `ai-one` | GET | `aiId` (string) |
| `ai-getModels` | GET | `apiUrl` (string), `apiKey` (string), `aiId`? |
| `ai-create` | POST | `name` (string), `apiUrl` (string), `apiKey` (string), `model` (string), `isEnabled` (boolean) |
| `ai-update` | POST | `aiId` (string), +6 optional |
| `ai-getAll` | GET | None |
| `ai-get` | GET | `aiId` (string) |
| `ai-delete` | POST | `aiId` (string) |
| `ai-getCustomProviders` | GET | None |
| `ai-saveCustomProviders` | POST | `providers` (object[]) |
| `ai-getEnabledProviders` | GET | None |
| `ai-analyzeLogs` | POST | `aiId` (string), `logs` (string), `context` ("build" | "runtime") |
| `ai-testConnection` | POST | `apiUrl` (string), `apiKey` (string), `model` (string), `aiId`? |
| `ai-suggest` | POST | `aiId` (string), `input` (string), `serverId`? |
| `ai-deploy` | POST | `environmentId` (string), `id` (string), `dockerCompose` (string), `envVariables` (string), `name` (string), `description` (string), `serverId`?, `domains`?, `configFiles`? |

## application

| Tool | Method | Parameters |
|------|--------|------------|
| `application-create` | POST | `name` (string), `environmentId` (string), +4 optional |
| `application-deployNginxQuickstart` | POST | `environmentId` (string), `serverId`? |
| `application-one` | GET | `applicationId` (string) |
| `application-setDeployFreeze` | POST | `applicationId` (string), `frozen` (boolean), `durationMinutes`?, `reason`? |
| `application-reload` | POST | `appName` (string), `applicationId` (string) |
| `application-delete` | POST | `applicationId` (string), `panelOnly`? |
| `application-stop` | POST | `applicationId` (string) |
| `application-start` | POST | `applicationId` (string) |
| `application-redeploy` | POST | `applicationId` (string), `title`?, `description`?, `force`? |
| `application-env-upsert` | POST | `applicationId` (string), `variables` (object), +4 optional |
| `application-saveBuildType` | POST | `applicationId` (string), `buildType` ("dockerfile" | "heroku_buildpacks" | "paketo_buildpacks" | "nixpacks" | "static" | "railpack"), `dockerfile` (string,null), `dockerContextPath` (string,null), `dockerBuildStage` (string | null), `herokuVersion` (string | null), `railpackVersion` (string | null), `publishDirectory`?, `isStaticSpa`? |
| `application-saveGithubProvider` | POST | `applicationId` (string), `repository` (string,null), `owner` (string,null), `buildPath` (string,null), `githubId` (string,null), `branch` (string), `triggerType` ("push" | "tag"), `enableSubmodules`?, `watchPaths`? |
| `application-saveGitlabProvider` | POST | `applicationId` (string), `gitlabBuildPath` (string,null), `gitlabOwner` (string,null), `gitlabRepository` (string,null), `gitlabId` (string,null), `gitlabProjectId` (integer | null), `gitlabPathNamespace` (string,null), `gitlabBranch` (string), `enableSubmodules`?, `watchPaths`? |
| `application-saveBitbucketProvider` | POST | `bitbucketBuildPath` (string,null), `bitbucketOwner` (string,null), `bitbucketRepository` (string,null), `bitbucketRepositorySlug` (string,null), `bitbucketId` (string,null), `applicationId` (string), `bitbucketBranch` (string), `enableSubmodules`?, `watchPaths`? |
| `application-saveGiteaProvider` | POST | `applicationId` (string), `giteaBuildPath` (string,null), `giteaOwner` (string,null), `giteaRepository` (string,null), `giteaId` (string,null), `giteaBranch` (string), `enableSubmodules`?, `watchPaths`? |
| `application-saveAzureDevopsProvider` | POST | `applicationId` (string), `azureDevopsBuildPath` (string,null), `azureDevopsProject` (string,null), `azureDevopsRepository` (string,null), `azureDevopsId` (string,null), `azureDevopsBranch` (string), `enableSubmodules`? |
| `application-saveDockerProvider` | POST | `dockerImage` (string,null), `applicationId` (string), `username` (string,null), `password` (string,null), `registryUrl` (string,null) |
| `application-saveGitProvider` | POST | `applicationId` (string), `customGitBuildPath` (string,null), `customGitUrl` (string,null), `watchPaths` (array | null), `customGitBranch` (string), `enableSubmodules`?, `customGitSSHKeyId`? |
| `application-disconnectGitProvider` | POST | `applicationId` (string) |
| `application-markRunning` | POST | `applicationId` (string) |
| `application-update` | POST | `applicationId` (string), +105 optional |
| `application-refreshToken` | POST | `applicationId` (string) |
| `application-deploy` | POST | `applicationId` (string), `title`?, `description`?, `force`? |
| `application-cleanQueues` | POST | `applicationId` (string) |
| `application-clearDeployments` | POST | `applicationId` (string) |
| `application-killBuild` | POST | `applicationId` (string) |
| `application-highAvailabilityStatus` | GET | `applicationId` (string), `workersOnly`? |
| `application-highAvailabilityReplicas` | GET | `applicationId` (string) |
| `application-setHighAvailability` | POST | `applicationId` (string), `enabled` (boolean), `workersOnly`? |
| `application-rebalanceHighAvailability` | POST | `applicationId` (string) |
| `application-readTraefikConfig` | GET | `applicationId` (string) |
| `application-dropDeployment` | POST | None |
| `application-updateTraefikConfig` | POST | `applicationId` (string), `traefikConfig` (string) |
| `application-move` | POST | `applicationId` (string), `targetEnvironmentId` (string) |
| `application-cancelDeployment` | POST | `applicationId` (string) |
| `application-search` | GET | +11 optional |
| `application-readLogs` | GET | `applicationId` (string), `tail`?, `since`?, `search`? |

## auditLog

| Tool | Method | Parameters |
|------|--------|------------|
| `auditLog-all` | GET | +11 optional |
| `auditLog-one` | GET | `id` (string) |
| `auditLog-export` | GET | +11 optional |

## azureDevops

| Tool | Method | Parameters |
|------|--------|------------|
| `azureDevops-create` | POST | `name` (string), `organizationUrl` (string), `personalAccessToken` (string) |
| `azureDevops-one` | GET | `azureDevopsId` (string) |
| `azureDevops-azureDevopsProviders` | GET | None |
| `azureDevops-getRepositories` | GET | `azureDevopsId` (string) |
| `azureDevops-getBranches` | GET | `project` (string), `repository` (string), `azureDevopsId`? |
| `azureDevops-testConnection` | POST | `organizationUrl` (string), `azureDevopsId`?, `personalAccessToken`? |
| `azureDevops-update` | POST | `azureDevopsId` (string), `name` (string), `organizationUrl` (string), `personalAccessToken`? |

## backup

| Tool | Method | Parameters |
|------|--------|------------|
| `backup-create` | POST | `schedule` (string), `prefix` (string), `destinationId` (string), `database` (string), `databaseType` ("postgres" | "mariadb" | "mysql" | "mongo" | "web-server" | "libsql"), `backupType` ("database" | "compose"), +13 optional |
| `backup-one` | GET | `backupId` (string) |
| `backup-update` | POST | `schedule` (string), `enabled` (boolean,null), `prefix` (string), `backupId` (string), `destinationId` (string), `database` (string), `keepLatestCount` (integer | null), `databaseType` ("postgres" | "mariadb" | "mysql" | "mongo" | "web-server" | "libsql"), +4 optional |
| `backup-remove` | POST | `backupId` (string) |
| `backup-manualBackupPostgres` | POST | `backupId` (string) |
| `backup-manualBackupMySql` | POST | `backupId` (string) |
| `backup-manualBackupMariadb` | POST | `backupId` (string) |
| `backup-manualBackupCompose` | POST | `backupId` (string) |
| `backup-manualBackupMongo` | POST | `backupId` (string) |
| `backup-manualBackupLibsql` | POST | `backupId` (string) |
| `backup-manualBackupWebServer` | POST | `backupId` (string) |
| `backup-listBackupFiles` | GET | `destinationId` (string), `search` (string), `serverId`?, `webServerBackups`? |
| `backup-listBackupFilesByBackupId` | GET | `backupId` (string) |

## bitbucket

| Tool | Method | Parameters |
|------|--------|------------|
| `bitbucket-create` | POST | `authId` (string), `name` (string), +7 optional |
| `bitbucket-one` | GET | `bitbucketId` (string) |
| `bitbucket-bitbucketProviders` | GET | None |
| `bitbucket-getBitbucketRepositories` | GET | `bitbucketId` (string) |
| `bitbucket-getBitbucketBranches` | GET | `owner` (string), `repo` (string), `bitbucketId`? |
| `bitbucket-testConnection` | POST | `bitbucketId` (string), +5 optional |
| `bitbucket-update` | POST | `bitbucketId` (string), `gitProviderId` (string), `name` (string), +6 optional |

## certificates

| Tool | Method | Parameters |
|------|--------|------------|
| `certificates-create` | POST | `name` (string), `certificateData` (string), `privateKey` (string), `organizationId` (string), `certificateId`?, `autoRenew`?, `serverId`? |
| `certificates-one` | GET | `certificateId` (string) |
| `certificates-remove` | POST | `certificateId` (string) |
| `certificates-all` | GET | None |
| `certificates-update` | POST | `certificateId` (string), `name`?, `certificateData`?, `privateKey`? |

## cluster

| Tool | Method | Parameters |
|------|--------|------------|
| `cluster-getNodes` | GET | `serverId`? |
| `cluster-removeWorker` | POST | `nodeId` (string), `serverId`? |
| `cluster-addWorker` | GET | `serverId`? |
| `cluster-addManager` | GET | `serverId`? |

## compose

| Tool | Method | Parameters |
|------|--------|------------|
| `compose_env_upsert` | POST | `composeId` (string), `variables` (object), `dryRun`?, `expectedRevision`? |
| `compose-create` | POST | `name` (string), `environmentId` (string), +6 optional |
| `compose-one` | GET | `composeId` (string) |
| `compose-setDeployFreeze` | POST | `composeId` (string), `frozen` (boolean), `durationMinutes`?, `reason`? |
| `compose-update` | POST | `composeId` (string), +49 optional |
| `compose-delete` | POST | `composeId` (string), `deleteVolumes`?, `panelOnly`? |
| `compose-cleanQueues` | POST | `composeId` (string) |
| `compose-clearDeployments` | POST | `composeId` (string) |
| `compose-killBuild` | POST | `composeId` (string) |
| `compose-loadServices` | GET | `composeId` (string), `type`? |
| `compose-loadMountsByService` | GET | `composeId` (string), `serviceName` (string) |
| `compose-fetchSourceType` | POST | `composeId` (string) |
| `compose-randomizeCompose` | POST | `composeId` (string), `suffix`? |
| `compose-isolatedDeployment` | POST | `composeId` (string), `suffix`? |
| `compose-getConvertedCompose` | GET | `composeId` (string) |
| `compose-deploy` | POST | `composeId` (string), +4 optional |
| `compose_deploy_exact` | POST | `composeId` (string), `expectedRevision` (string), `idempotencyKey` (string), `force`? |
| `compose-redeploy` | POST | `composeId` (string), +4 optional |
| `compose-stop` | POST | `composeId` (string) |
| `compose-start` | POST | `composeId` (string) |
| `compose-getDefaultCommand` | GET | `composeId` (string) |
| `compose-refreshToken` | POST | `composeId` (string) |
| `compose-deployTemplate` | POST | `environmentId` (string), `id` (string), `serverId`?, `baseUrl`? |
| `compose-templates` | GET | `baseUrl`? |
| `compose-getTags` | GET | `baseUrl`? |
| `compose-disconnectGitProvider` | POST | `composeId` (string) |
| `compose-move` | POST | `composeId` (string), `targetEnvironmentId` (string) |
| `compose-processTemplate` | POST | `base64` (string), `composeId` (string) |
| `compose-previewTemplate` | POST | `base64` (string), `appName` (string), `serverId`? |
| `compose-import` | POST | `base64` (string), `composeId` (string) |
| `compose-cancelDeployment` | POST | `composeId` (string) |
| `compose-search` | GET | +8 optional |
| `compose-readLogs` | GET | `composeId` (string), `containerId` (string), `tail`?, `since`?, `search`? |

## customRole

| Tool | Method | Parameters |
|------|--------|------------|
| `customRole-all` | GET | None |
| `customRole-create` | POST | `roleName` (string), `permissions` (object), `allowedDomains`?, `requireHttps`? |
| `customRole-update` | POST | `roleName` (string), `permissions` (object), `newRoleName`?, `allowedDomains`?, `requireHttps`? |
| `customRole-remove` | POST | `roleName` (string) |
| `customRole-membersByRole` | GET | `roleName` (string) |
| `customRole-getStatements` | GET | None |

## deployment

| Tool | Method | Parameters |
|------|--------|------------|
| `deployment_reconcile` | POST | `composeId` (string), `operationId` (string), `repair`?, `force`? |
| `deployment-all` | GET | `applicationId` (string) |
| `deployment-allByCompose` | GET | `composeId` (string) |
| `deployment-allByServer` | GET | `serverId` (string) |
| `deployment-allCentralized` | GET | None |
| `deployment-queueList` | GET | None |
| `deployment-allByType` | GET | `id` (string), `type` ("application" | "compose" | "server" | "schedule" | "previewDeployment" | "backup" | "volumeBackup") |
| `deployment-killProcess` | POST | `deploymentId` (string) |
| `deployment-removeDeployment` | POST | `deploymentId` (string) |
| `deployment-readLogs` | GET | `deploymentId` (string), `tail`? |

## destination

| Tool | Method | Parameters |
|------|--------|------------|
| `destination-create` | POST | `name` (string), `provider` (string,null), `bucket` (string), `region` (string), `endpoint` (string), `additionalFlags` (array | null), +6 optional |
| `destination-testConnection` | POST | `name` (string), `provider` (string,null), `bucket` (string), `region` (string), `endpoint` (string), `additionalFlags` (array | null), +7 optional |
| `destination-one` | GET | `destinationId` (string) |
| `destination-all` | GET | None |
| `destination-backupOptions` | GET | None |
| `destination-volumeBackupOptions` | GET | None |
| `destination-remove` | POST | `destinationId` (string) |
| `destination-update` | POST | `name` (string), `bucket` (string), `region` (string), `endpoint` (string), `destinationId` (string), `provider` (string,null), `additionalFlags` (array | null), +6 optional |

## dnsProvider

| Tool | Method | Parameters |
|------|--------|------------|
| `dnsProvider-create` | POST | `name` (string), `config` (object) |
| `dnsProvider-update` | POST | `dnsProviderId` (string), `name` (string), `config` (object) |
| `dnsProvider-remove` | POST | `dnsProviderId` (string) |
| `dnsProvider-all` | GET | None |
| `dnsProvider-one` | GET | `dnsProviderId` (string) |
| `dnsProvider-testConnection` | POST | `dnsProviderId`?, `config`? |
| `dnsProvider-listZones` | GET | `dnsProviderId` (string) |
| `dnsProvider-listRecords` | GET | `dnsProviderId` (string), `zoneId` (string) |
| `dnsProvider-createRecord` | POST | `type` ("A" | "AAAA" | "CNAME" | "MX" | "TXT" | "NS" | "SRV" | "CAA" | "PTR"), `name` (string), `content` (string), `dnsProviderId` (string), `zoneId` (string), `ttl`?, `proxied`? |
| `dnsProvider-updateRecord` | POST | `type` ("A" | "AAAA" | "CNAME" | "MX" | "TXT" | "NS" | "SRV" | "CAA" | "PTR"), `name` (string), `content` (string), `dnsProviderId` (string), `zoneId` (string), `recordId` (string), `ttl`?, `proxied`? |
| `dnsProvider-deleteRecord` | POST | `dnsProviderId` (string), `zoneId` (string), `recordId` (string) |

## docker

| Tool | Method | Parameters |
|------|--------|------------|
| `docker-getContainers` | GET | `serverId`? |
| `docker-getServerHealth` | GET | `serverId`?, `sinceHours`? |
| `docker-restartContainer` | POST | `containerId` (string), `serverId`? |
| `docker-startContainer` | POST | `containerId` (string), `serverId`? |
| `docker-stopContainer` | POST | `containerId` (string), `serverId`? |
| `docker-killContainer` | POST | `containerId` (string), `serverId`? |
| `docker-removeContainer` | POST | `containerId` (string), `serverId`? |
| `docker-getConfig` | GET | `containerId` (string), `serverId`? |
| `docker-getContainersByAppNameMatch` | GET | `appName` (string), `appType`?, `serverId`? |
| `docker-getContainersByAppLabel` | GET | `appName` (string), `type` ("standalone" | "swarm"), `serverId`? |
| `docker-getStackContainersByAppName` | GET | `appName` (string), `serverId`? |
| `docker-getServiceContainersByAppName` | GET | `appName` (string), `serverId`? |
| `docker-uploadFileToContainer` | POST | None |
| `docker-listContainerFiles` | GET | `containerId` (string), `path` (string), `serverId`? |
| `docker-readContainerFile` | GET | `containerId` (string), `path` (string), `serverId`? |
| `docker-writeContainerFile` | POST | `containerId` (string), `path` (string), `content` (string), `serverId`? |
| `docker-deleteContainerFile` | POST | `containerId` (string), `path` (string), `serverId`? |
| `docker-getEvents` | GET | `serverId`?, `minutes`? |

## dockerDiskUsage

| Tool | Method | Parameters |
|------|--------|------------|
| `dockerDiskUsage-getDiskUsage` | GET | `detailLimit`?, `serverId`? |
| `dockerDiskUsage-getBuildCache` | GET | `serverId`? |
| `dockerDiskUsage-pruneBuildCache` | POST | `serverId`? |

## dockerImage

| Tool | Method | Parameters |
|------|--------|------------|
| `dockerImage-getImages` | GET | `serverId`? |
| `dockerImage-getImageConfig` | GET | `imageRef` (string), `serverId`? |
| `dockerImage-removeImage` | POST | `repository` (string), `tag` (string), `id` (string), `force`?, `serverId`? |

## dockerVolume

| Tool | Method | Parameters |
|------|--------|------------|
| `dockerVolume-getVolumes` | GET | `serverId`? |
| `dockerVolume-getVolumesSize` | GET | `serverId`? |
| `dockerVolume-listVolumeFiles` | GET | `volumeName` (string), `path` (string), `serverId`? |
| `dockerVolume-readVolumeFile` | GET | `volumeName` (string), `path` (string), `serverId`? |
| `dockerVolume-writeVolumeFile` | POST | `volumeName` (string), `path` (string), `content` (string), `serverId`? |
| `dockerVolume-deleteVolumeFile` | POST | `volumeName` (string), `path` (string), `serverId`? |
| `dockerVolume-getVolumeConfig` | GET | `volumeName` (string), `serverId`? |
| `dockerVolume-removeVolume` | POST | `volumeName` (string), `serverId`? |

## domain

| Tool | Method | Parameters |
|------|--------|------------|
| `domain-create` | POST | `host` (string), +15 optional |
| `domain-byApplicationId` | GET | `applicationId` (string) |
| `domain-byComposeId` | GET | `composeId` (string) |
| `domain-generateDomain` | POST | `appName` (string), `serverId`? |
| `domain-restriction` | GET | None |
| `domain-canGenerateTraefikMeDomains` | GET | `serverId` (string) |
| `domain-update` | POST | `host` (string), `domainId` (string), +13 optional |
| `domain-toggleEnable` | POST | `domainId` (string) |
| `domain-one` | GET | `domainId` (string) |
| `domain-delete` | POST | `domainId` (string) |
| `domain-validateDomain` | POST | `domain` (string), `serverId`? |

## domainOverview

| Tool | Method | Parameters |
|------|--------|------------|
| `domainOverview-list` | GET | None |
| `domainOverview-traefikLogs` | GET | `serverId`? |
| `domainOverview-deleteUnusedCertificates` | POST | `serverId` (string | null), `domains` (string | object[]) |
| `domainOverview-clearStaleDeletionLock` | POST | `serverId` (string | null) |
| `domainOverview-recoverTraefik` | POST | `serverId` (string | null) |

## env

| Tool | Method | Parameters |
|------|--------|------------|
| `env-keys` | GET | `scope` ("application" | "compose" | "postgres" | "mysql" | "mariadb" | "mongo" | "redis" | "libsql" | "project" | "environment"), `id` (string), `field`?, `layout`? |
| `env-apply` | POST | `scope` ("application" | "compose" | "postgres" | "mysql" | "mariadb" | "mongo" | "redis" | "libsql" | "project" | "environment"), `id` (string), +8 optional |

## environment

| Tool | Method | Parameters |
|------|--------|------------|
| `environment-create` | POST | `name` (string), `projectId` (string), `description`? |
| `environment-one` | GET | `environmentId` (string) |
| `environment-setDeployFreeze` | POST | `environmentId` (string), `frozen` (boolean), `durationMinutes`?, `reason`? |
| `environment-byProjectId` | GET | `projectId` (string) |
| `environment-remove` | POST | `environmentId` (string) |
| `environment-update` | POST | `environmentId` (string), `name`?, `description`?, `env`? |
| `environment-duplicate` | POST | `environmentId` (string), `name` (string), `description`? |
| `environment-search` | GET | +6 optional |

## forwardAuth

| Tool | Method | Parameters |
|------|--------|------------|
| `forwardAuth-getAuthDomain` | GET | `serverId` (string,null) |
| `forwardAuth-setAuthDomain` | POST | `serverId` (string,null), `authDomain` (string), `https`?, `certificateType`?, `customCertResolver`? |
| `forwardAuth-removeAuthDomain` | POST | `serverId` (string,null) |
| `forwardAuth-listProviders` | GET | None |
| `forwardAuth-serverStatus` | GET | None |
| `forwardAuth-deployOnServer` | POST | `serverId` (string,null), `providerId` (string) |
| `forwardAuth-removeOnServer` | POST | `serverId` (string,null) |
| `forwardAuth-status` | GET | `domainId` (string) |
| `forwardAuth-enable` | POST | `domainId` (string) |
| `forwardAuth-disable` | POST | `domainId` (string) |
| `forwardAuth-setPreviewEnabled` | POST | `applicationId` (string), `enabled` (boolean) |
| `forwardAuth-setAllowlist` | POST | `applicationId` (string), `emails` (array | null), `groups` (array | null), `emailDomains` (array | null) |

## gitea

| Tool | Method | Parameters |
|------|--------|------------|
| `gitea-create` | POST | `giteaUrl` (string), `name` (string), +14 optional |
| `gitea-one` | GET | `giteaId` (string) |
| `gitea-giteaProviders` | GET | None |
| `gitea-getGiteaRepositories` | GET | `giteaId` (string) |
| `gitea-getGiteaBranches` | GET | `owner` (string), `repositoryName` (string), `giteaId`? |
| `gitea-testConnection` | POST | `giteaId`?, `organizationName`? |
| `gitea-update` | POST | `giteaId` (string), `giteaUrl` (string), `gitProviderId` (string), `name` (string), +12 optional |
| `gitea-getGiteaUrl` | GET | `giteaId` (string) |

## github

| Tool | Method | Parameters |
|------|--------|------------|
| `github-one` | GET | `githubId` (string) |
| `github-getGithubRepositories` | GET | `githubId` (string) |
| `github-getGithubBranches` | GET | `repo` (string), `owner` (string), `githubId`? |
| `github-getGithubComposeFiles` | GET | `repo` (string), `owner` (string), `branch` (string), `githubId` (string) |
| `github-githubProviders` | GET | None |
| `github-testConnection` | POST | `githubId` (string) |
| `github-update` | POST | `githubId` (string), `name` (string), `gitProviderId` (string), `githubAppName` (string) |

## gitlab

| Tool | Method | Parameters |
|------|--------|------------|
| `gitlab-create` | POST | `authId` (string), `name` (string), `gitlabUrl` (string), +7 optional |
| `gitlab-one` | GET | `gitlabId` (string) |
| `gitlab-gitlabProviders` | GET | None |
| `gitlab-getGitlabRepositories` | GET | `gitlabId` (string) |
| `gitlab-getGitlabBranches` | GET | `owner` (string), `repo` (string), `id`?, `gitlabId`?, `gitlabPathNamespace`? |
| `gitlab-testConnection` | POST | `gitlabId` (string), `groupName`? |
| `gitlab-update` | POST | `name` (string), `gitlabId` (string), `gitlabUrl` (string), `gitProviderId` (string), +6 optional |

## gitProvider

| Tool | Method | Parameters |
|------|--------|------------|
| `gitProvider-getAll` | GET | None |
| `gitProvider-toggleShare` | POST | `gitProviderId` (string), `sharedWithOrganization` (boolean) |
| `gitProvider-repositoryExclusions` | GET | `gitProviderId` (string) |
| `gitProvider-updateRepositoryExclusions` | POST | `gitProviderId` (string), `excludedRepositories` (object[]) |
| `gitProvider-allForPermissions` | GET | None |
| `gitProvider-remove` | POST | `gitProviderId` (string) |

## libsql

| Tool | Method | Parameters |
|------|--------|------------|
| `libsql-create` | POST | `name` (string), `appName` (string), `dockerImage` (string), `environmentId` (string), `databaseUser` (string), `databasePassword` (string), `sqldNode` ("primary" | "replica"), `sqldPrimaryUrl` (string,null), `enableNamespaces` (boolean), `serverId` (string,null), `description`? |
| `libsql-one` | GET | `libsqlId` (string) |
| `libsql-start` | POST | `libsqlId` (string) |
| `libsql-stop` | POST | `libsqlId` (string) |
| `libsql-saveExternalPorts` | POST | `libsqlId` (string), `externalPort`?, `externalGRPCPort`?, `externalAdminPort`? |
| `libsql-deploy` | POST | `libsqlId` (string) |
| `libsql-changeStatus` | POST | `libsqlId` (string), `applicationStatus` ("idle" | "running" | "done" | "error") |
| `libsql-remove` | POST | `libsqlId` (string), `panelOnly`? |
| `libsql-reload` | POST | `libsqlId` (string), `appName` (string) |
| `libsql-update` | POST | `libsqlId` (string), +34 optional |
| `libsql-move` | POST | `libsqlId` (string), `targetEnvironmentId` (string) |
| `libsql-rebuild` | POST | `libsqlId` (string) |
| `libsql-readLogs` | GET | `libsqlId` (string), `tail`?, `since`?, `search`? |

## licenseKey

| Tool | Method | Parameters |
|------|--------|------------|
| `licenseKey-activate` | POST | `licenseKey` (string) |
| `licenseKey-validate` | POST | None |
| `licenseKey-deactivate` | POST | None |
| `licenseKey-getEnterpriseSettings` | GET | None |
| `licenseKey-haveValidLicenseKey` | GET | None |
| `licenseKey-updateEnterpriseSettings` | POST | `enableEnterpriseFeatures`? |

## mariadb

| Tool | Method | Parameters |
|------|--------|------------|
| `mariadb-create` | POST | `name` (string), `environmentId` (string), `databaseName` (string), `databaseUser` (string), `databasePassword` (string), +5 optional |
| `mariadb-one` | GET | `mariadbId` (string) |
| `mariadb-start` | POST | `mariadbId` (string) |
| `mariadb-stop` | POST | `mariadbId` (string) |
| `mariadb-saveExternalPort` | POST | `mariadbId` (string), `externalPort` (number,null) |
| `mariadb-deploy` | POST | `mariadbId` (string) |
| `mariadb-changeStatus` | POST | `mariadbId` (string), `applicationStatus` ("idle" | "running" | "done" | "error") |
| `mariadb-remove` | POST | `mariadbId` (string), `panelOnly`? |
| `mariadb-reload` | POST | `mariadbId` (string), `appName` (string) |
| `mariadb-update` | POST | `mariadbId` (string), +34 optional |
| `mariadb-changePassword` | POST | `mariadbId` (string), `password` (string), `type`? |
| `mariadb-move` | POST | `mariadbId` (string), `targetEnvironmentId` (string) |
| `mariadb-rebuild` | POST | `mariadbId` (string) |
| `mariadb-search` | GET | +8 optional |
| `mariadb-readLogs` | GET | `mariadbId` (string), `tail`?, `since`?, `search`? |

## mcp

| Tool | Method | Parameters |
|------|--------|------------|
| `mcp-settings` | GET | None |
| `mcp-client` | GET | `clientId` (string) |
| `mcp-connections` | GET | None |

## mongo

| Tool | Method | Parameters |
|------|--------|------------|
| `mongo-create` | POST | `name` (string), `environmentId` (string), `databaseUser` (string), `databasePassword` (string), +5 optional |
| `mongo-one` | GET | `mongoId` (string) |
| `mongo-start` | POST | `mongoId` (string) |
| `mongo-stop` | POST | `mongoId` (string) |
| `mongo-saveExternalPort` | POST | `mongoId` (string), `externalPort` (number,null) |
| `mongo-deploy` | POST | `mongoId` (string) |
| `mongo-changeStatus` | POST | `mongoId` (string), `applicationStatus` ("idle" | "running" | "done" | "error") |
| `mongo-reload` | POST | `mongoId` (string), `appName` (string) |
| `mongo-remove` | POST | `mongoId` (string), `panelOnly`? |
| `mongo-update` | POST | `mongoId` (string), +33 optional |
| `mongo-changePassword` | POST | `mongoId` (string), `password` (string) |
| `mongo-move` | POST | `mongoId` (string), `targetEnvironmentId` (string) |
| `mongo-rebuild` | POST | `mongoId` (string) |
| `mongo-search` | GET | +8 optional |
| `mongo-readLogs` | GET | `mongoId` (string), `tail`?, `since`?, `search`? |

## mounts

| Tool | Method | Parameters |
|------|--------|------------|
| `mounts-create` | POST | `type` ("bind" | "volume" | "file"), `mountPath` (string), `serviceId` (string), +5 optional |
| `mounts-remove` | POST | `mountId` (string) |
| `mounts-one` | GET | `mountId` (string) |
| `mounts-readFileContent` | GET | `mountId` (string) |
| `mounts-update` | POST | `mountId` (string), +7 optional |
| `mounts-allNamedByApplicationId` | GET | `applicationId` (string) |
| `mounts-listByServiceId` | GET | `serviceType` (string), `serviceId` (string) |

## mysql

| Tool | Method | Parameters |
|------|--------|------------|
| `mysql-create` | POST | `name` (string), `environmentId` (string), `databaseName` (string), `databaseUser` (string), `databasePassword` (string), +5 optional |
| `mysql-one` | GET | `mysqlId` (string) |
| `mysql-start` | POST | `mysqlId` (string) |
| `mysql-stop` | POST | `mysqlId` (string) |
| `mysql-saveExternalPort` | POST | `mysqlId` (string), `externalPort` (number,null) |
| `mysql-deploy` | POST | `mysqlId` (string) |
| `mysql-changeStatus` | POST | `mysqlId` (string), `applicationStatus` ("idle" | "running" | "done" | "error") |
| `mysql-reload` | POST | `mysqlId` (string), `appName` (string) |
| `mysql-remove` | POST | `mysqlId` (string), `panelOnly`? |
| `mysql-update` | POST | `mysqlId` (string), +34 optional |
| `mysql-changePassword` | POST | `mysqlId` (string), `password` (string), `type`? |
| `mysql-move` | POST | `mysqlId` (string), `targetEnvironmentId` (string) |
| `mysql-rebuild` | POST | `mysqlId` (string) |
| `mysql-search` | GET | +8 optional |
| `mysql-readLogs` | GET | `mysqlId` (string), `tail`?, `since`?, `search`? |

## network

| Tool | Method | Parameters |
|------|--------|------------|
| `network-all` | GET | `serverId`? |
| `network-one` | GET | `networkId` (string) |
| `network-create` | POST | `name` (string), +8 optional |
| `network-networksToSync` | GET | `serverId`? |
| `network-import` | POST | `names` (string[]), `serverId`? |
| `network-inspect` | GET | `networkId` (string) |
| `network-recreate` | POST | `networkId` (string) |
| `network-resync` | POST | `networkId` (string) |
| `network-remove` | POST | `networkId` (string) |

## notification

| Tool | Method | Parameters |
|------|--------|------------|
| `notification-createSlack` | POST | `appBuildError` (boolean), `databaseBackup` (boolean), `dokployBackup` (boolean), `volumeBackup` (boolean), `dokployRestart` (boolean), `name` (string), `appDeploy` (boolean), `dockerCleanup` (boolean), `serverThreshold` (boolean), `webhookUrl` (string), `channel` (string), `dokployBackupErrorsOnly`?, `projectIds`? |
| `notification-updateSlack` | POST | `notificationId` (string), `slackId` (string), +14 optional |
| `notification-testSlackConnection` | POST | `webhookUrl` (string), `channel` (string), `notificationId`? |
| `notification-createTelegram` | POST | `appBuildError` (boolean), `databaseBackup` (boolean), `dokployBackup` (boolean), `volumeBackup` (boolean), `dokployRestart` (boolean), `name` (string), `appDeploy` (boolean), `dockerCleanup` (boolean), `serverThreshold` (boolean), `botToken` (string), `chatId` (string), `messageThreadId` (string), `dokployBackupErrorsOnly`?, `projectIds`? |
| `notification-updateTelegram` | POST | `notificationId` (string), `telegramId` (string), +15 optional |
| `notification-testTelegramConnection` | POST | `botToken` (string), `chatId` (string), `messageThreadId` (string), `notificationId`? |
| `notification-createDiscord` | POST | `appBuildError` (boolean), `databaseBackup` (boolean), `dokployBackup` (boolean), `volumeBackup` (boolean), `dokployRestart` (boolean), `name` (string), `appDeploy` (boolean), `dockerCleanup` (boolean), `serverThreshold` (boolean), `webhookUrl` (string), `decoration` (boolean), `dokployBackupErrorsOnly`?, `projectIds`? |
| `notification-updateDiscord` | POST | `notificationId` (string), `discordId` (string), +14 optional |
| `notification-testDiscordConnection` | POST | `webhookUrl` (string), `decoration`?, `notificationId`? |
| `notification-createEmail` | POST | `appBuildError` (boolean), `databaseBackup` (boolean), `dokployBackup` (boolean), `volumeBackup` (boolean), `dokployRestart` (boolean), `name` (string), `appDeploy` (boolean), `dockerCleanup` (boolean), `serverThreshold` (boolean), `smtpServer` (string), `smtpPort` (number), `username` (string), `password` (string), `fromAddress` (string), `toAddresses` (string[]), `dokployBackupErrorsOnly`?, `projectIds`? |
| `notification-updateEmail` | POST | `notificationId` (string), `emailId` (string), +18 optional |
| `notification-testEmailConnection` | POST | `smtpServer` (string), `smtpPort` (number), `username` (string), `password` (string), `toAddresses` (string[]), `fromAddress` (string), `notificationId`? |
| `notification-createResend` | POST | `appBuildError` (boolean), `databaseBackup` (boolean), `dokployBackup` (boolean), `volumeBackup` (boolean), `dokployRestart` (boolean), `name` (string), `appDeploy` (boolean), `dockerCleanup` (boolean), `serverThreshold` (boolean), `apiKey` (string), `fromAddress` (string), `toAddresses` (string[]), `dokployBackupErrorsOnly`?, `projectIds`? |
| `notification-updateResend` | POST | `notificationId` (string), `resendId` (string), +15 optional |
| `notification-testResendConnection` | POST | `apiKey` (string), `fromAddress` (string), `toAddresses` (string[]), `notificationId`? |
| `notification-remove` | POST | `notificationId` (string) |
| `notification-one` | GET | `notificationId` (string) |
| `notification-all` | GET | None |
| `notification-createGotify` | POST | `appBuildError` (boolean), `databaseBackup` (boolean), `dokployBackup` (boolean), `volumeBackup` (boolean), `dokployRestart` (boolean), `name` (string), `appDeploy` (boolean), `dockerCleanup` (boolean), `serverThreshold` (boolean), `serverUrl` (string), `appToken` (string), `priority` (number), `decoration` (boolean), `dokployBackupErrorsOnly`?, `projectIds`? |
| `notification-updateGotify` | POST | `notificationId` (string), `gotifyId` (string), +16 optional |
| `notification-testGotifyConnection` | POST | `serverUrl` (string), `appToken` (string), `priority` (number), `decoration`?, `notificationId`? |
| `notification-createNtfy` | POST | `appBuildError` (boolean), `databaseBackup` (boolean), `dokployBackup` (boolean), `volumeBackup` (boolean), `dokployRestart` (boolean), `name` (string), `appDeploy` (boolean), `dockerCleanup` (boolean), `serverThreshold` (boolean), `serverUrl` (string), `topic` (string), `accessToken` (string), `priority` (number), `dokployBackupErrorsOnly`?, `projectIds`? |
| `notification-updateNtfy` | POST | `notificationId` (string), `ntfyId` (string), +16 optional |
| `notification-testNtfyConnection` | POST | `serverUrl` (string), `topic` (string), `accessToken` (string), `priority` (number), `notificationId`? |
| `notification-createMattermost` | POST | `appBuildError` (boolean), `databaseBackup` (boolean), `dokployBackup` (boolean), `volumeBackup` (boolean), `dokployRestart` (boolean), `name` (string), `appDeploy` (boolean), `dockerCleanup` (boolean), `serverThreshold` (boolean), `webhookUrl` (string), +4 optional |
| `notification-updateMattermost` | POST | `notificationId` (string), `mattermostId` (string), +15 optional |
| `notification-testMattermostConnection` | POST | `webhookUrl` (string), `channel`?, `username`?, `notificationId`? |
| `notification-createCustom` | POST | `name` (string), `endpoint` (string), +11 optional |
| `notification-updateCustom` | POST | `notificationId` (string), `customId` (string), +14 optional |
| `notification-testCustomConnection` | POST | `endpoint` (string), `headers`?, `notificationId`? |
| `notification-createLark` | POST | `appBuildError` (boolean), `databaseBackup` (boolean), `dokployBackup` (boolean), `volumeBackup` (boolean), `dokployRestart` (boolean), `name` (string), `appDeploy` (boolean), `dockerCleanup` (boolean), `serverThreshold` (boolean), `webhookUrl` (string), `dokployBackupErrorsOnly`?, `projectIds`? |
| `notification-updateLark` | POST | `notificationId` (string), `larkId` (string), +13 optional |
| `notification-testLarkConnection` | POST | `webhookUrl` (string), `notificationId`? |
| `notification-createTeams` | POST | `appBuildError` (boolean), `databaseBackup` (boolean), `dokployBackup` (boolean), `volumeBackup` (boolean), `dokployRestart` (boolean), `name` (string), `appDeploy` (boolean), `dockerCleanup` (boolean), `serverThreshold` (boolean), `webhookUrl` (string), `dokployBackupErrorsOnly`?, `projectIds`? |
| `notification-updateTeams` | POST | `notificationId` (string), `teamsId` (string), +13 optional |
| `notification-testTeamsConnection` | POST | `webhookUrl` (string), `notificationId`? |
| `notification-createPushover` | POST | `name` (string), `userKey` (string), `apiToken` (string), +13 optional |
| `notification-updatePushover` | POST | `notificationId` (string), `pushoverId` (string), +17 optional |
| `notification-testPushoverConnection` | POST | `userKey` (string), `apiToken` (string), `priority` (number), `notificationId`?, `retry`?, `expire`? |
| `notification-getEmailProviders` | GET | None |

## organization

| Tool | Method | Parameters |
|------|--------|------------|
| `organization-create` | POST | `name` (string), `logo`? |
| `organization-all` | GET | None |
| `organization-one` | GET | `organizationId` (string) |
| `organization-update` | POST | `organizationId` (string), `name` (string), `logo`?, `defaultRole`? |
| `organization-signInCompliance` | GET | None |
| `organization-delete` | POST | `organizationId` (string) |
| `organization-inviteMember` | POST | `email` (string), `role` (string) |
| `organization-allInvitations` | GET | None |
| `organization-removeInvitation` | POST | `invitationId` (string) |
| `organization-updateMemberRole` | POST | `memberId` (string), `role` (string) |
| `organization-setDefault` | POST | `organizationId` (string) |
| `organization-active` | GET | None |

## overview

| Tool | Method | Parameters |
|------|--------|------------|
| `overview-services` | GET | None |
| `overview-backups` | GET | None |
| `overview-backupSchedules` | GET | None |
| `overview-domains` | GET | None |

## patch

| Tool | Method | Parameters |
|------|--------|------------|
| `patch-create` | POST | `filePath` (string), `content` (string), +4 optional |
| `patch-one` | GET | `patchId` (string) |
| `patch-byEntityId` | GET | `id` (string), `type` ("application" | "compose") |
| `patch-update` | POST | `patchId` (string), +6 optional |
| `patch-delete` | POST | `patchId` (string) |
| `patch-toggleEnabled` | POST | `patchId` (string), `enabled` (boolean) |
| `patch-ensureRepo` | POST | `id` (string), `type` ("application" | "compose") |
| `patch-readRepoDirectories` | GET | `id` (string), `type` ("application" | "compose"), `repoPath` (string) |
| `patch-readRepoFile` | GET | `id` (string), `type` ("application" | "compose"), `filePath` (string) |
| `patch-saveFileAsPatch` | POST | `id` (string), `type` ("application" | "compose"), `filePath` (string), `content` (string), `patchType`? |
| `patch-markFileForDeletion` | POST | `id` (string), `type` ("application" | "compose"), `filePath` (string) |
| `patch-cleanPatchRepos` | POST | `serverId`? |

## port

| Tool | Method | Parameters |
|------|--------|------------|
| `port-create` | POST | `publishedPort` (number), `publishMode` ("ingress" | "host"), `targetPort` (number), `protocol` ("tcp" | "udp"), `applicationId` (string) |
| `port-one` | GET | `portId` (string) |
| `port-delete` | POST | `portId` (string) |
| `port-update` | POST | `portId` (string), `publishedPort` (number), `publishMode` ("ingress" | "host"), `targetPort` (number), `protocol` ("tcp" | "udp") |

## postgres

| Tool | Method | Parameters |
|------|--------|------------|
| `postgres-create` | POST | `name` (string), `databaseName` (string), `databaseUser` (string), `databasePassword` (string), `environmentId` (string), +4 optional |
| `postgres-one` | GET | `postgresId` (string) |
| `postgres-start` | POST | `postgresId` (string) |
| `postgres-stop` | POST | `postgresId` (string) |
| `postgres-saveExternalPort` | POST | `postgresId` (string), `externalPort` (number,null) |
| `postgres-deploy` | POST | `postgresId` (string) |
| `postgres-changeStatus` | POST | `postgresId` (string), `applicationStatus` ("idle" | "running" | "done" | "error") |
| `postgres-remove` | POST | `postgresId` (string), `panelOnly`? |
| `postgres-reload` | POST | `postgresId` (string), `appName` (string) |
| `postgres-update` | POST | `postgresId` (string), +33 optional |
| `postgres-changePassword` | POST | `postgresId` (string), `password` (string) |
| `postgres-move` | POST | `postgresId` (string), `targetEnvironmentId` (string) |
| `postgres-rebuild` | POST | `postgresId` (string) |
| `postgres-search` | GET | +8 optional |
| `postgres-readLogs` | GET | `postgresId` (string), `tail`?, `since`?, `search`? |

## previewDeployment

| Tool | Method | Parameters |
|------|--------|------------|
| `previewDeployment-create` | POST | `applicationId` (string), `branch`?, `tag`? |
| `previewDeployment-all` | GET | `applicationId` (string) |
| `previewDeployment-one` | GET | `previewDeploymentId` (string) |
| `previewDeployment-delete` | POST | `previewDeploymentId` (string) |
| `previewDeployment-deploy` | POST | `previewDeploymentId` (string) |
| `previewDeployment-redeploy` | POST | `previewDeploymentId` (string), `title`?, `description`? |

## project

| Tool | Method | Parameters |
|------|--------|------------|
| `project-create` | POST | `name` (string), `description`?, `env`? |
| `project-one` | GET | `projectId` (string) |
| `project-all` | GET | None |
| `project-reassign` | POST | `userId` (string), `projectIds` (string[]), `environmentIds` (string[]), `services` (object[]) |
| `project-allForPermissions` | GET | None |
| `project-homeStats` | GET | None |
| `project-onboardingStatus` | GET | None |
| `project-saveOnboardingStep` | POST | `step` (string) |
| `project-completeOnboarding` | POST | None |
| `project-search` | GET | +5 optional |
| `project-remove` | POST | `projectId` (string) |
| `project-update` | POST | `projectId` (string), `name`?, `description`?, `env`? |
| `project-duplicate` | POST | `sourceEnvironmentId` (string), `name` (string), +4 optional |

## redirects

| Tool | Method | Parameters |
|------|--------|------------|
| `redirects-create` | POST | `regex` (string), `replacement` (string), `permanent` (boolean), `applicationId` (string) |
| `redirects-one` | GET | `redirectId` (string) |
| `redirects-delete` | POST | `redirectId` (string) |
| `redirects-update` | POST | `redirectId` (string), `regex` (string), `replacement` (string), `permanent` (boolean) |

## redis

| Tool | Method | Parameters |
|------|--------|------------|
| `redis-create` | POST | `name` (string), `databasePassword` (string), `environmentId` (string), +4 optional |
| `redis-one` | GET | `redisId` (string) |
| `redis-start` | POST | `redisId` (string) |
| `redis-reload` | POST | `redisId` (string), `appName` (string) |
| `redis-stop` | POST | `redisId` (string) |
| `redis-saveExternalPort` | POST | `redisId` (string), `externalPort` (number,null) |
| `redis-deploy` | POST | `redisId` (string) |
| `redis-changeStatus` | POST | `redisId` (string), `applicationStatus` ("idle" | "running" | "done" | "error") |
| `redis-remove` | POST | `redisId` (string), `panelOnly`? |
| `redis-update` | POST | `redisId` (string), +31 optional |
| `redis-changePassword` | POST | `redisId` (string), `password` (string) |
| `redis-move` | POST | `redisId` (string), `targetEnvironmentId` (string) |
| `redis-rebuild` | POST | `redisId` (string) |
| `redis-search` | GET | +8 optional |
| `redis-readLogs` | GET | `redisId` (string), `tail`?, `since`?, `search`? |

## registry

| Tool | Method | Parameters |
|------|--------|------------|
| `registry-create` | POST | `registryName` (string), `username` (string), `password` (string), `registryUrl` (string), `registryType` ("cloud"), `imagePrefix` (string,null), `serverId`? |
| `registry-remove` | POST | `registryId` (string) |
| `registry-update` | POST | `registryId` (string), +7 optional |
| `registry-all` | GET | None |
| `registry-one` | GET | `registryId` (string) |
| `registry-testRegistry` | POST | `username` (string), `password` (string), `registryUrl` (string), `registryType` ("cloud"), `registryName`?, `imagePrefix`?, `serverId`? |
| `registry-testRegistryById` | POST | `registryId`?, `serverId`? |

## resourceLimitProfile

| Tool | Method | Parameters |
|------|--------|------------|
| `resourceLimitProfile-all` | GET | None |
| `resourceLimitProfile-servers` | GET | None |
| `resourceLimitProfile-create` | POST | `name` (string), `limits` (object) |
| `resourceLimitProfile-update` | POST | `name` (string), `limits` (object), `resourceLimitProfileId` (string) |
| `resourceLimitProfile-remove` | POST | `resourceLimitProfileId` (string) |
| `resourceLimitProfile-assign` | POST | `serverId` (string | null), `resourceLimitProfileId` (string | null) |
| `resourceLimitProfile-forService` | GET | `id` (string), `type` ("application" | "compose" | "postgres" | "mysql" | "mariadb" | "mongo" | "redis" | "libsql") |
| `resourceLimitProfile-setOverride` | POST | `id` (string), `type` ("application" | "compose" | "postgres" | "mysql" | "mariadb" | "mongo" | "redis" | "libsql"), `enabled` (boolean), `memoryLimit`?, `cpuLimit`? |

## rollback

| Tool | Method | Parameters |
|------|--------|------------|
| `rollback-delete` | POST | `rollbackId` (string) |
| `rollback-rollback` | POST | `rollbackId` (string) |

## sandbox

| Tool | Method | Parameters |
|------|--------|------------|
| `sandbox-templates` | GET | None |
| `sandbox-create` | POST | +13 optional |
| `sandbox-one` | GET | `sandboxId` (string) |
| `sandbox-list` | GET | `serverId`? |
| `sandbox-exec` | POST | `sandboxId` (string), `cmd` (string), `cwd`?, `env`?, `timeoutMs`? |
| `sandbox-writeFile` | POST | `sandboxId` (string), `path` (string), `content` (string), `encoding`?, `mode`? |
| `sandbox-readFile` | GET | `sandboxId` (string), `path` (string), `encoding`? |
| `sandbox-listFiles` | GET | `sandboxId` (string), `path`? |
| `sandbox-setTimeout` | POST | `sandboxId` (string), `timeoutMs` (integer) |
| `sandbox-kill` | POST | `sandboxId` (string) |
| `sandbox-remove` | POST | `sandboxId` (string) |

## schedule

| Tool | Method | Parameters |
|------|--------|------------|
| `schedule-create` | POST | `name` (string), `cronExpression` (string), `command` (string), +12 optional |
| `schedule-update` | POST | `scheduleId` (string), `name` (string), `cronExpression` (string), `command` (string), +11 optional |
| `schedule-delete` | POST | `scheduleId` (string) |
| `schedule-list` | GET | `id` (string), `scheduleType` ("application" | "compose" | "server" | "dokploy-server") |
| `schedule-one` | GET | `scheduleId` (string) |
| `schedule-runManually` | POST | `scheduleId` (string) |

## scim

| Tool | Method | Parameters |
|------|--------|------------|
| `scim-listConnections` | GET | None |
| `scim-revokeCredential` | POST | `connectionId` (string), `credentialId` (string) |
| `scim-decommissionConnection` | POST | `connectionId` (string) |
| `scim-events` | GET | `connectionId` (string) |

## security

| Tool | Method | Parameters |
|------|--------|------------|
| `security-create` | POST | `applicationId` (string), `username` (string), `password` (string) |
| `security-one` | GET | `securityId` (string) |
| `security-delete` | POST | `securityId` (string) |
| `security-update` | POST | `securityId` (string), `username` (string), `password` (string) |

## server

| Tool | Method | Parameters |
|------|--------|------------|
| `server-create` | POST | `name` (string), `ipAddress` (string), `port` (integer), `username` (string), `sshKeyId` (string,null), `serverType` ("deploy" | "build"), `enableDockerCleanup`? |
| `server-connectStatus` | GET | `sshKeyId` (string) |
| `server-connectFailure` | GET | None |
| `server-setupLog` | GET | `serverId` (string) |
| `server-one` | GET | `serverId` (string) |
| `server-getDefaultCommand` | GET | `serverId` (string) |
| `server-getServices` | GET | `serverId` (string) |
| `server-all` | GET | None |
| `server-allForPermissions` | GET | None |
| `server-checkConnection` | GET | `serverId` (string) |
| `server-count` | GET | None |
| `server-withSSHKey` | GET | None |
| `server-buildServers` | GET | None |
| `server-setup` | POST | `serverId` (string) |
| `server-validate` | GET | `serverId` (string) |
| `server-security` | GET | `serverId` (string) |
| `server-components` | GET | `serverId` (string) |
| `server-setupMonitoring` | POST | `serverId` (string), `agentConfig`? |
| `server-getAgentSettings` | GET | `serverId` (string) |
| `server-remove` | POST | `serverId` (string) |
| `server-update` | POST | `name` (string), `serverId` (string), `ipAddress` (string), `port` (integer), `username` (string), `sshKeyId` (string,null), `serverType` ("deploy" | "build"), `enableDockerCleanup`?, `command`? |
| `server-updateBuildsConcurrency` | POST | `serverId` (string), `buildsConcurrency` (integer) |
| `server-updateBuildTimeout` | POST | `serverId` (string), `buildTimeoutMinutes` (integer) |
| `server-publicIp` | GET | None |
| `server-getServerTime` | GET | None |
| `server-getAgentMetrics` | GET | `range` ("1h" | "12h" | "24h" | "7d" | "30d"), `serverId`? |
| `server-getAgentLatestContainers` | GET | `serverId`? |
| `server-getAgentSendError` | GET | `serverId`? |
| `server-getAgentContainerMetrics` | GET | `appName` (string), `range` ("1h" | "12h" | "24h" | "7d" | "30d"), `serverId`?, `serviceId`? |
| `server-getContainerResourceStats` | GET | None |
| `server-getContainerProcesses` | GET | `containerId` (string) |

## serverSecurity

| Tool | Method | Parameters |
|------|--------|------------|
| `serverSecurity-fail2banStatus` | GET | `serverId` (string) |
| `serverSecurity-configureFail2ban` | POST | `serverId` (string), `bantime` (number | integer), `findtime` (integer), `maxretry` (integer), `ignoreip` (string | string | string | string[]) |
| `serverSecurity-setFail2banEnabled` | POST | `serverId` (string), `enabled` (boolean) |
| `serverSecurity-banIp` | POST | `serverId` (string), `ip` (string | string) |
| `serverSecurity-unbanIp` | POST | `serverId` (string), `jail` (string), `ip` (string | string) |
| `serverSecurity-exposedPorts` | GET | `serverId` (string) |
| `serverSecurity-sshSecurity` | GET | `serverId` (string) |
| `serverSecurity-updateSshSettings` | POST | `serverId` (string), `passwordAuthentication` (boolean), `permitRootLogin` ("yes" | "prohibit-password" | "no"), `maxAuthTries` (integer) |
| `serverSecurity-removeAuthorizedKey` | POST | `serverId` (string), `fingerprint` (string) |
| `serverSecurity-pendingUpdates` | GET | `serverId` (string) |
| `serverSecurity-disconnectSession` | POST | `serverId` (string), `terminal` (string), `banIp`? |
| `serverSecurity-activity` | GET | `serverId` (string) |

## settings

| Tool | Method | Parameters |
|------|--------|------------|
| `settings-getWebServerSettings` | GET | None |
| `settings-getStartupStatus` | GET | None |
| `settings-reloadServer` | POST | None |
| `settings-cleanAllDeploymentQueue` | POST | None |
| `settings-reloadTraefik` | POST | `serverId`? |
| `settings-hostStack` | GET | None |
| `settings-hostDockerUpgrade` | GET | None |
| `settings-certificateConflicts` | GET | `serverId`? |
| `settings-fixCertificateConflicts` | POST | `hosts` (string[]), `serverId`? |
| `settings-toggleDashboard` | POST | `enableDashboard`?, `serverId`? |
| `settings-cleanUnusedImages` | POST | `serverId`? |
| `settings-cleanUnusedVolumes` | POST | `serverId`? |
| `settings-cleanStoppedContainers` | POST | `serverId`? |
| `settings-cleanDockerBuilder` | POST | `serverId`? |
| `settings-cleanDockerPrune` | POST | `serverId`? |
| `settings-cleanAll` | POST | `serverId`? |
| `settings-cleanMonitoring` | POST | None |
| `settings-getDockerDiskUsage` | GET | `detailLimit`? |
| `settings-getDiskUsageHistory` | GET | `period` ("1d" | "3d" | "7d" | "30d"), `utcOffsetMinutes`? |
| `settings-saveSSHPrivateKey` | POST | `sshPrivateKey` (string) |
| `settings-assignDomainServer` | POST | `host` (string), `certificateType` ("letsencrypt" | "none" | "custom"), `letsEncryptEmail`?, `https`? |
| `settings-cleanSSHPrivateKey` | POST | None |
| `settings-updateDockerCleanup` | POST | `enableDockerCleanup` (boolean), `serverId`? |
| `settings-updateRemoteServersOnly` | POST | `remoteServersOnly` (boolean) |
| `settings-updateBuildsConcurrency` | POST | `buildsConcurrency` (integer) |
| `settings-updateBuildTimeout` | POST | `buildTimeoutMinutes` (integer) |
| `settings-updateEnforceSSO` | POST | `enforceSSO` (boolean) |
| `settings-readTraefikConfig` | GET | None |
| `settings-updateTraefikConfig` | POST | `traefikConfig` (string) |
| `settings-readWebServerTraefikConfig` | GET | None |
| `settings-updateWebServerTraefikConfig` | POST | `traefikConfig` (string) |
| `settings-readMiddlewareTraefikConfig` | GET | None |
| `settings-updateMiddlewareTraefikConfig` | POST | `traefikConfig` (string) |
| `settings-getUpdateData` | POST | None |
| `settings-updateServer` | POST | `keepImages` (integer | null) |
| `settings-getServerUpdateStatus` | GET | None |
| `settings-getUpdateDiskSpace` | GET | None |
| `settings-freeUpdateDiskSpace` | POST | `buildCache` (boolean) |
| `settings-getDokployVersion` | GET | None |
| `settings-getDokployVersionData` | GET | None |
| `settings-getReleaseTag` | GET | None |
| `settings-getDokployImageKeepCount` | GET | None |
| `settings-getDokployImages` | GET | None |
| `settings-readDirectories` | GET | `serverId`? |
| `settings-updateTraefikFile` | POST | `path` (string), `traefikConfig` (string), `serverId`? |
| `settings-readTraefikFile` | GET | `path` (string), `serverId`? |
| `settings-getIp` | GET | None |
| `settings-updateServerIp` | POST | `serverIp` (string) |
| `settings-getOpenApiDocument` | GET | None |
| `settings-readTraefikEnv` | GET | `serverId`? |
| `settings-getPanelPortStatus` | GET | None |
| `settings-togglePanelPort` | POST | `enable` (boolean) |
| `settings-haveTraefikDashboardPortEnabled` | GET | `serverId`? |
| `settings-haveActivateRequests` | GET | None |
| `settings-toggleRequests` | POST | `enable` (boolean) |
| `settings-isCloud` | GET | None |
| `settings-demo` | GET | None |
| `settings-isAdminPresent` | GET | None |
| `settings-getPostHogConfig` | GET | None |
| `settings-isUserSubscribed` | GET | None |
| `settings-health` | GET | None |
| `settings-checkInfrastructureHealth` | GET | None |
| `settings-setupGPU` | POST | `serverId`? |
| `settings-checkGPUStatus` | GET | `serverId`? |
| `settings-updateTraefikPorts` | POST | `additionalPorts` (object[]), `serverId`? |
| `settings-getTraefikPorts` | GET | `serverId`? |
| `settings-getTraefikOverview` | GET | `serverId`? |
| `settings-updateTraefik` | POST | `serverId`? |
| `settings-updateLogCleanup` | POST | `cronExpression` (unknown | null) |
| `settings-getLogCleanupStatus` | GET | None |
| `settings-getDokployCloudIps` | GET | None |

## sshKey

| Tool | Method | Parameters |
|------|--------|------------|
| `sshKey-create` | POST | `name` (string), `privateKey` (string), `publicKey` (string), `organizationId` (string), `description`? |
| `sshKey-remove` | POST | `sshKeyId` (string) |
| `sshKey-one` | GET | `sshKeyId` (string) |
| `sshKey-all` | GET | None |
| `sshKey-allForApps` | GET | None |
| `sshKey-generate` | POST | `type`? |
| `sshKey-update` | POST | `sshKeyId` (string), `name`?, `description`?, `lastUsedAt`? |

## sso

| Tool | Method | Parameters |
|------|--------|------------|
| `sso-showSignInWithSSO` | GET | None |
| `sso-enforceSSO` | GET | None |
| `sso-listProviders` | GET | None |
| `sso-getTrustedOrigins` | GET | None |
| `sso-one` | GET | `providerId` (string) |
| `sso-update` | POST | `providerId` (string), `issuer` (string), `domains` (string[]), +4 optional |
| `sso-deleteProvider` | POST | `providerId` (string) |
| `sso-register` | POST | `providerId` (string), `issuer` (string), `domains` (string[]), +4 optional |
| `sso-addTrustedOrigin` | POST | `origin` (string) |
| `sso-removeTrustedOrigin` | POST | `origin` (string) |
| `sso-updateTrustedOrigin` | POST | `oldOrigin` (string), `newOrigin` (string) |

## stripe

| Tool | Method | Parameters |
|------|--------|------------|
| `stripe-getCurrentPlan` | GET | None |
| `stripe-hasChatSupport` | GET | None |
| `stripe-getBillingStatus` | GET | None |
| `stripe-getProducts` | GET | None |
| `stripe-createCheckoutSession` | POST | `tier` ("legacy" | "hobby" | "startup"), `productId` (string), `serverQuantity` (number), `isAnnual` (boolean), `fromOnboarding`? |
| `stripe-createCustomerPortalSession` | POST | None |
| `stripe-upgradeSubscription` | POST | `tier` ("hobby" | "startup"), `serverQuantity` (number), `isAnnual` (boolean) |
| `stripe-canCreateMoreServers` | GET | None |
| `stripe-updateInvoiceNotifications` | POST | `enabled` (boolean) |
| `stripe-getInvoices` | GET | None |

## swarm

| Tool | Method | Parameters |
|------|--------|------------|
| `swarm-getNodes` | GET | `serverId`? |
| `swarm-getNodeInfo` | GET | `nodeId` (string), `serverId`? |
| `swarm-getNodeApps` | GET | `serverId`? |
| `swarm-getContainerStats` | GET | `serverId`? |

## tag

| Tool | Method | Parameters |
|------|--------|------------|
| `tag-create` | POST | `name` (string), `color`? |
| `tag-all` | GET | None |
| `tag-one` | GET | `tagId` (string) |
| `tag-update` | POST | `tagId` (string), +4 optional |
| `tag-remove` | POST | `tagId` (string) |
| `tag-assignToProject` | POST | `projectId` (string), `tagId` (string) |
| `tag-removeFromProject` | POST | `projectId` (string), `tagId` (string) |
| `tag-bulkAssign` | POST | `projectId` (string), `tagIds` (string[]) |

## telemetryProvider

| Tool | Method | Parameters |
|------|--------|------------|
| `telemetryProvider-create` | POST | `name` (string), `providerType` ("loki" | "datadog" | "betterstack" | "elasticsearch" | "splunk_hec" | "aws_cloudwatch" | "prometheus_remote_write" | "new_relic" | "influxdb"), `signals` ("logs" | "metrics"[]), +5 optional |
| `telemetryProvider-update` | POST | `telemetryProviderId` (string), +8 optional |
| `telemetryProvider-remove` | POST | `telemetryProviderId` (string) |
| `telemetryProvider-all` | GET | None |
| `telemetryProvider-one` | GET | `telemetryProviderId` (string) |
| `telemetryProvider-testConnection` | POST | `providerType` ("loki" | "datadog" | "betterstack" | "elasticsearch" | "splunk_hec" | "aws_cloudwatch" | "prometheus_remote_write" | "new_relic" | "influxdb"), `signals` ("logs" | "metrics"[]), +6 optional |
| `telemetryProvider-testConnectionById` | POST | `telemetryProviderId` (string), `signals`? |
| `telemetryProvider-serverStatus` | GET | None |
| `telemetryProvider-deployOnServer` | POST | `providerIds` (string[]), `serverId`? |
| `telemetryProvider-removeOnServer` | POST | `serverId`? |
| `telemetryProvider-availableTypes` | GET | None |

## user

| Tool | Method | Parameters |
|------|--------|------------|
| `user-all` | GET | None |
| `user-one` | GET | `userId` (string) |
| `user-session` | GET | None |
| `user-get` | GET | None |
| `user-signInRequirementStatus` | GET | None |
| `user-signInRequirementOrgs` | GET | None |
| `user-getPermissions` | GET | None |
| `user-listPasskeys` | GET | None |
| `user-haveRootAccess` | GET | None |
| `user-getBackups` | GET | None |
| `user-getServerMetrics` | GET | None |
| `user-update` | POST | +7 optional |
| `user-listSessions` | GET | None |
| `user-revokeSession` | POST | `sessionId` (string) |
| `user-getUserByToken` | GET | `token` (string) |
| `user-getMonitoringStatus` | GET | None |
| `user-remove` | POST | `userId` (string) |
| `user-hasPassword` | GET | None |
| `user-assignPermissions` | POST | `id` (string), `accessedProjects` (string[]), `accessedEnvironments` (string[]), `accessedServices` (string[]), `accessedGitProviders` (string[]), `accessedServers` (string[]), `canCreateProjects` (boolean), `canCreateServices` (boolean), `canDeleteProjects` (boolean), `canDeleteServices` (boolean), `canAccessToDocker` (boolean), `canAccessToTraefikFiles` (boolean), `canAccessToAPI` (boolean), `canAccessToSSHKeys` (boolean), `canAccessToGitProviders` (boolean), `canDeleteEnvironments` (boolean), `canCreateEnvironments` (boolean) |
| `user-getInvitations` | GET | None |
| `user-generateToken` | POST | None |
| `user-deleteApiKey` | POST | `apiKeyId` (string) |
| `user-createApiKey` | POST | `name` (string), `metadata` (object), +9 optional |
| `user-checkUserOrganizations` | GET | `userId` (string) |
| `user-createUserWithCredentials` | POST | `email` (string), `password` (string), `role` (string) |
| `user-sendInvitation` | POST | `invitationId` (string), `notificationId` (string) |
| `user-getBookmarkedTemplates` | GET | None |
| `user-toggleTemplateBookmark` | POST | `templateId` (string) |

## vaultProvider

| Tool | Method | Parameters |
|------|--------|------------|
| `vaultProvider-create` | POST | `name` (string), `config` (object), `assignments` (object[]) |
| `vaultProvider-update` | POST | `vaultProviderId` (string), `name` (string), `config` (object), `assignments` (object[]) |
| `vaultProvider-remove` | POST | `vaultProviderId` (string) |
| `vaultProvider-all` | GET | None |
| `vaultProvider-one` | GET | `vaultProviderId` (string) |
| `vaultProvider-testConnection` | POST | `vaultProviderId`?, `config`? |
| `vaultProvider-listSecretNames` | GET | `vaultProviderId` (string), `projectId` (string), `environmentId`? |

## volumeBackups

| Tool | Method | Parameters |
|------|--------|------------|
| `volumeBackups-list` | GET | `id` (string), `volumeBackupType` ("application" | "postgres" | "mysql" | "mariadb" | "mongo" | "redis" | "compose" | "libsql") |
| `volumeBackups-create` | POST | `name` (string), `volumeName` (string), `prefix` (string), `cronExpression` (string), `destinationId` (string), +15 optional |
| `volumeBackups-one` | GET | `volumeBackupId` (string) |
| `volumeBackups-delete` | POST | `volumeBackupId` (string) |
| `volumeBackups-update` | POST | `name` (string), `volumeName` (string), `prefix` (string), `cronExpression` (string), `destinationId` (string), `volumeBackupId` (string), +15 optional |
| `volumeBackups-runManually` | POST | `volumeBackupId` (string) |

## whitelabeling

| Tool | Method | Parameters |
|------|--------|------------|
| `whitelabeling-get` | GET | None |
| `whitelabeling-update` | POST | `whitelabelingConfig` (object) |
| `whitelabeling-reset` | POST | None |
| `whitelabeling-getPublic` | GET | None |

## Annotations

All tools include semantic annotations to help MCP clients understand their behavior:

- **readOnlyHint**: GET endpoints that only retrieve data
- **destructiveHint**: Mutations that delete, replace, deploy, or conditionally repair resources
- **idempotentHint**: GET endpoints and exact deploy repeated with identical arguments only
- **openWorldHint**: All tools interact with the external Dokploy API
