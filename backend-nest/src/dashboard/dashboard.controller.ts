import {
  Controller,
  Get,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { DashboardService } from './dashboard.service';
import { TokenAuthGuard } from '../auth/token-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { GetUser } from '../auth/get-user.decorator';

@Controller()
@UseGuards(TokenAuthGuard)
export class DashboardController {
  constructor(private dashboardService: DashboardService) {}

  @Get('admin/metrics')
  @UseGuards(RolesGuard)
  @Roles('admin')
  @HttpCode(HttpStatus.OK)
  adminMetrics() {
    return this.dashboardService.adminMetrics();
  }

  @Get('admin/activity')
  @UseGuards(RolesGuard)
  @Roles('admin')
  activity(@Query('date') date?: string) {
    return this.dashboardService.activity(date);
  }

  @Get('admin/notifications')
  @UseGuards(RolesGuard)
  @Roles('admin')
  @HttpCode(HttpStatus.OK)
  adminNotifications() {
    return this.dashboardService.adminNotifications();
  }

  @Get('org/metrics')
  @UseGuards(RolesGuard)
  @Roles('organization', 'admin')
  @HttpCode(HttpStatus.OK)
  orgMetrics(@GetUser() user: { id: bigint; university: string | null }) {
    return this.dashboardService.orgMetrics(user);
  }
}
