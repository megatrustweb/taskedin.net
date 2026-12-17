\getenv app_password TASKEDIN_DATABASE_PASSWORD
\if :{?app_password}
\else
  \quit
\endif

CREATE ROLE taskedin_staging LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION PASSWORD :'app_password';
CREATE DATABASE taskedin_staging OWNER taskedin_staging;
