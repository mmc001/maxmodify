#pragma once
#include <Arduino.h>
#ifndef CM
#define CM 1
#define INC 2
#endif
class Ultrasonic {
  uint8_t trigger,echo;
  unsigned long timeout;
public:
  Ultrasonic(uint8_t trig,uint8_t input,unsigned long limit=30000UL):trigger(trig),echo(input),timeout(limit){}
  void setTimeout(unsigned long us){timeout=us;}
  unsigned long timing(){
    pinMode(trigger,OUTPUT);pinMode(echo,INPUT);
    digitalWrite(trigger, LOW);delayMicroseconds(3);
    digitalWrite(trigger,HIGH);delayMicroseconds(10);
    digitalWrite(trigger,LOW);
    return pulseInLong(echo,HIGH,timeout);
  }
  unsigned int read(uint8_t unit=CM){
    const unsigned int scale=unit==INC?148:58;
    return (timing()+scale/2)/scale;
  }
  unsigned int distanceRead(uint8_t unit=CM){return read(unit);}
};
