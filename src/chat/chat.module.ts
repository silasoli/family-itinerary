import { Module } from '@nestjs/common';
import { AppointmentsModule } from '../appointments/appointments.module';
import { Clock } from '../common/clock';
import { TripsModule } from '../trips/trips.module';
import { ChatController } from './controllers/chat.controller';
import { AiClient } from './services/ai-client.service';
import { ChatService } from './services/chat.service';
import { openAiClientProvider } from './services/openai-client.provider';

@Module({
  imports: [TripsModule, AppointmentsModule],
  controllers: [ChatController],
  providers: [openAiClientProvider, AiClient, ChatService, Clock],
})
export class ChatModule {}
