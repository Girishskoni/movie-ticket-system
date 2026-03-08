import { Controller, Get, Post, Body, Param, UseGuards, Request } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { TicketsService } from './tickets.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@ApiTags('Tickets')
@Controller('tickets')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth('JWT-auth')
export class TicketsController {
  constructor(private readonly ticketsService: TicketsService) {}

  @Get('active')
  @ApiOperation({ summary: 'Get active tickets' })
  @ApiResponse({ status: 200, description: 'List of active tickets' })
  async getActiveTickets(@Request() req: any) {
    return this.ticketsService.getActiveTickets(req.user.id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get ticket details' })
  @ApiResponse({ status: 200, description: 'Ticket details' })
  async getTicket(@Request() req: any, @Param('id') id: string) {
    return this.ticketsService.getTicketById(id, req.user.id);
  }

  @Post(':id/share')
  @ApiOperation({ summary: 'Share ticket' })
  @ApiResponse({ status: 200, description: 'Share information' })
  async shareTicket(@Request() req: any, @Param('id') id: string) {
    return this.ticketsService.shareTicket(id, req.user.id);
  }

  @Post(':id/validate')
  @ApiOperation({ summary: 'Validate ticket (for theater staff)' })
  @ApiResponse({ status: 200, description: 'Validation result' })
  async validateTicket(
    @Param('id') id: string,
    @Body() dto: { qrData: string },
  ) {
    return this.ticketsService.validateTicket(id, dto.qrData);
  }
}
