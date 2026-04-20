const { createLogger, format, transports } = require('winston');

const logger = createLogger({
  level: 'info', // Minimum level to log
  format: format.combine(
    format.timestamp(),
    format.printf(({ timestamp, level, message }) => {
      return `${timestamp} [${level.toUpperCase()}]: ${message}`;
    })
  ),
  transports: [
    new transports.Console(), // Log to console
    new transports.File({ filename: 'logger.log' }), // Log all levels to a general file
    new transports.File({ filename: 'warnings.log', level: 'warn' }), // Log only warnings and above to a specific file
    new transports.File({ filename: 'errors.log', level: 'error' }) // Log only errors to another specific file
  ]
});

module.exports = logger;
