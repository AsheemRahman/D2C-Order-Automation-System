import app from './app';
import { connectDB } from './config/db';
import { ENV } from './config/env';

const startServer = async () => {
  try {
    // Connect to database
    await connectDB();

    const PORT = parseInt(ENV.PORT, 10) || 5000;
    app.listen(PORT, () => {
      console.log(`====================================================`);
      console.log(` D2C Order Automation Backend`);
      console.log(` Server running on http://localhost:${PORT}`);
      console.log(` Environment: ${ENV.NODE_ENV}`);
      console.log(` Health check: http://localhost:${PORT}/api/health`);
      console.log(`====================================================`);
    });
  } catch (error) {
    console.error('Fatal error starting server:', error);
    process.exit(1);
  }
};

startServer();
