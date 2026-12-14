module.exports = {
  apps: [
    {
      name: 'restrocore-rms-api',
      cwd: './backend',
      script: 'src/server.js',
      instances: 1, // Single instance keeps Socket.IO rooms synchronized without Redis adapter
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '512M',
      kill_timeout: 12000,
      env_production: {
        NODE_ENV: 'production',
        PORT: 5000,
      },
      out_file: './backend/logs/pm2-out.log',
      error_file: './backend/logs/pm2-error.log',
      merge_logs: true,
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
    },
  ],
};
